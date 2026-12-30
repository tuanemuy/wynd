import { createServer, type RequestListener, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import {
  createSampleLinkProfileSource,
  type SampleAccounts,
} from "@repo/core/adapters/sample/linkProfileSource";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createInstagramLinkProfileSource } from "../linkProfileSource";
import {
  type Account,
  describeLinkProfileSource,
  link,
} from "./linkProfileSourceContract";

const logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
const servers: Server[] = [];

afterEach(() => {
  for (const server of servers.splice(0)) server.close();
  vi.clearAllMocks();
});

/** The adapter, asking a server that answers as the Graph API does. */
async function sourceOf(answer: RequestListener) {
  const server = createServer(answer);
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return createInstagramLinkProfileSource(
    { userId: "17841400000000000", accessToken: "secret-token" },
    logger,
    `http://127.0.0.1:${port}/v27.0`,
  );
}

const answering =
  (status: number, body: unknown): RequestListener =>
  (_, response) => {
    response.writeHead(status, { "Content-Type": "application/json" });
    response.end(typeof body === "string" ? body : JSON.stringify(body));
  };

const UNKNOWN_USER = {
  error: {
    message: "Invalid user id",
    type: "OAuthException",
    code: 110,
    error_subcode: 2207013,
  },
};
const LIMITED = {
  error: { message: "Application request limit reached", code: 4 },
};

const graphApi =
  (accounts: Readonly<Record<string, Account>>): RequestListener =>
  (request, response) => {
    const url = new URL(request.url ?? "", "http://localhost");
    const [, handle = ""] =
      /^business_discovery\.username\(([^)]+)\)\{name,biography,profile_picture_url\}$/.exec(
        url.searchParams.get("fields") ?? "",
      ) ?? [];
    const isRight =
      request.method === "GET" &&
      url.pathname === "/v27.0/17841400000000000" &&
      url.searchParams.get("access_token") === "secret-token";
    const account = accounts[handle];
    const { name, bio, iconUrl } = account ?? {};
    const reply = !isRight
      ? answering(400, { error: { message: "Bad request", code: 100 } })
      : account?.professional
        ? answering(200, {
            // A field that is not set is left out.
            business_discovery: {
              ...(name ? { name } : {}),
              ...(bio ? { biography: bio } : {}),
              ...(iconUrl ? { profile_picture_url: iconUrl } : {}),
              id: "17841400000000001",
            },
            id: "17841400000000000",
          })
        : answering(400, UNKNOWN_USER);
    reply(request, response);
  };

describeLinkProfileSource("Instagram", {
  holding: (accounts) => sourceOf(graphApi(accounts)),
  unreachable: () => sourceOf((request) => request.socket.destroy()),
  refusing: () => sourceOf(answering(403, LIMITED)),
});

describeLinkProfileSource("the sample", {
  holding: async (accounts) => {
    const samples: Exclude<SampleAccounts, "unavailable"> = Object.fromEntries(
      Object.entries(accounts)
        .filter(([, { professional }]) => professional)
        .map(([handle, { name, bio, iconUrl }]) => [
          handle,
          { displayName: name, bio, iconUrl },
        ]),
    );
    return createSampleLinkProfileSource(samples);
  },
  unreachable: async () => createSampleLinkProfileSource("unavailable"),
  refusing: async () => createSampleLinkProfileSource("unavailable"),
});

describe("createInstagramLinkProfileSource", () => {
  const CAFE = link("https://instagram.com/cafe_a");
  const UNAVAILABLE = { ok: false, error: { kind: "SourceUnavailable" } };

  it.each([
    ["an expired token", 400, { error: { code: 190, message: "Expired" } }],
    ["another failure with the code", 400, { error: { code: 110 } }],
    ["an outage", 500, "<html>Oops</html>"],
    ["an answer of another shape", 200, { id: "1" }],
  ])("does not take %s for a missing account", async (_, status, body) => {
    const source = await sourceOf(answering(status, body));
    expect(await source.fetch(CAFE)).toEqual(UNAVAILABLE);
  });

  it("takes empty texts for none", async () => {
    const source = await sourceOf(
      answering(200, { business_discovery: { name: "", biography: "" } }),
    );
    expect(await source.fetch(CAFE)).toMatchObject({
      value: { displayName: null, bio: null },
    });
  });

  it("never logs the token", async () => {
    const answers = [
      answering(403, LIMITED),
      ((request) => request.socket.destroy()) as RequestListener,
      answering(302, ""),
    ];
    for (const answer of answers) {
      await (await sourceOf(answer)).fetch(CAFE);
    }
    expect(logger.warn).toHaveBeenCalledTimes(3);
    expect(JSON.stringify(logger.warn.mock.calls)).not.toContain("secret");
    expect(logger.warn).toHaveBeenCalledWith(expect.any(String), {
      status: 403,
      code: 4,
      subcode: undefined,
    });
  });

  it("gives up on a server that does not answer", async () => {
    const timeout = vi
      .spyOn(AbortSignal, "timeout")
      .mockReturnValue(AbortSignal.abort());
    const source = await sourceOf(() => {});
    expect(await source.fetch(CAFE)).toEqual(UNAVAILABLE);
    expect(timeout).toHaveBeenCalledExactlyOnceWith(10_000);
    timeout.mockRestore();
  });

  it("does not follow a redirect with the token", async () => {
    const elsewhere = vi.fn();
    const source = await sourceOf((request, response) => {
      if (request.url?.startsWith("/elsewhere")) elsewhere();
      response.writeHead(302, { Location: "/elsewhere" });
      response.end();
    });
    expect(await source.fetch(CAFE)).toEqual(UNAVAILABLE);
    expect(elsewhere).not.toHaveBeenCalled();
  });
});
