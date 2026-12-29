import { createServer, type RequestListener, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import {
  createSampleOwnerIdentities,
  type SampleOwnerIdentities,
} from "@repo/core/adapters/sample/ownerIdentityProvider";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createInstagramOwnerIdentityProvider } from "../ownerIdentityProvider";
import {
  describeOwnerIdentityProvider,
  describePersonalAccounts,
  type Service,
  type SignedInAccount,
} from "./ownerIdentityProviderContract";

const CALLBACK = "https://wynd.example/owner/callback";
const APP = {
  appId: "123",
  appSecret: "app-secret",
  configId: "456",
  redirectUri: CALLBACK,
};
const logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
const servers: Server[] = [];

afterEach(() => {
  for (const server of servers.splice(0)) server.close();
  vi.clearAllMocks();
});

/** The adapter, asking a server that answers as the Graph API does. */
async function providerOf(answer: RequestListener) {
  const server = createServer(answer);
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return createInstagramOwnerIdentityProvider(
    APP,
    logger,
    `http://127.0.0.1:${port}/v27.0`,
  );
}

const reply = (
  response: Parameters<RequestListener>[1],
  status: number,
  body: unknown,
) => {
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(typeof body === "string" ? body : JSON.stringify(body));
};
const badCode = (error_subcode: number) => ({
  error: {
    message: "Error validating verification code",
    type: "OAuthException",
    code: 100,
    error_subcode,
  },
});

type Shared = readonly Pick<SignedInAccount, "accountId" | "username">[];

/** The two calls of a sign-in, over the codes that were issued. */
function graphApi(codes: Map<string, Shared>): RequestListener {
  return (request, response) => {
    const url = new URL(request.url ?? "", "http://localhost");
    const query = Object.fromEntries(url.searchParams);
    if (url.pathname === "/v27.0/oauth/access_token") {
      const isRight =
        request.method === "GET" &&
        query.client_id === APP.appId &&
        query.client_secret === APP.appSecret &&
        query.redirect_uri === CALLBACK;
      const { code = "" } = query;
      const shared = isRight ? codes.get(code) : undefined;
      codes.delete(code);
      if (!shared) return reply(response, 400, badCode(36009));
      codes.set(`token ${code}`, shared);
      return reply(response, 200, {
        access_token: `token ${code}`,
        token_type: "bearer",
      });
    }
    const shared = codes.get(query.access_token ?? "");
    if (
      url.pathname !== "/v27.0/me/assigned_instagram_accounts" ||
      query.fields !== "id,username" ||
      !shared
    ) {
      return reply(response, 400, { error: { code: 190 } });
    }
    reply(response, 200, {
      data: shared.map(({ accountId: id, username }) => ({ id, username })),
    });
  };
}

function issuer() {
  const codes = new Map<string, Shared>();
  let issued = 0;
  const allow = (...accounts: SignedInAccount[]) => {
    issued += 1;
    codes.set(`c${issued}`, accounts);
    return `c${issued}`;
  };
  return { codes, allow };
}

describeOwnerIdentityProvider("Instagram", {
  reachable: async () => {
    const { codes, allow } = issuer();
    return {
      provider: await providerOf(graphApi(codes)),
      allow,
      // Meta answers alike for every code that it does not take.
      expired: () => "expired-code",
      ofAnotherApp: () => "code-of-another-app",
      canceled: "access_denied",
      refused: "access_denied",
    };
  },
  unreachable: async () => ({
    provider: await providerOf((request) => request.socket.destroy()),
    allow: () => "c1",
  }),
});

function sample(clock = { now: () => new Date() }) {
  const identities = createSampleOwnerIdentities(
    { signInUrl: "http://localhost:3000/dev/instagram", callbackUrl: CALLBACK },
    clock,
  );
  return identities;
}
const answerOf = (
  identities: SampleOwnerIdentities,
  name: "code" | "error",
  answer: Parameters<SampleOwnerIdentities["answer"]>[1],
) =>
  new URL(identities.answer("s-123", answer)).searchParams.get(name) ?? "none";
const allowOn =
  (identities: SampleOwnerIdentities) =>
  ({ accountId, username, kind }: SignedInAccount) =>
    answerOf(identities, "code", {
      kind: "allow",
      account: {
        accountId,
        handle: username,
        professional: kind !== "personal",
      },
    });

const reachableSample = async (): Promise<Service> => {
  const TEN_MINUTES = 10 * 60_000;
  let ago = 0;
  const identities = sample({ now: () => new Date(Date.now() - ago) });
  return {
    provider: identities.provider,
    allow: allowOn(identities),
    expired: (account) => {
      ago = TEN_MINUTES;
      const code = allowOn(identities)(account);
      ago = 0;
      return code;
    },
    ofAnotherApp: allowOn(sample()),
    canceled: answerOf(identities, "error", { kind: "cancel" }),
    refused: answerOf(identities, "error", { kind: "refusePersonal" }),
  };
};
describeOwnerIdentityProvider("the sample", {
  reachable: reachableSample,
  unreachable: async () => {
    const identities = sample();
    return {
      provider: identities.provider,
      allow: () => answerOf(identities, "code", { kind: "outage" }),
    };
  },
});
describePersonalAccounts("the sample", { reachable: reachableSample });

describe("createInstagramOwnerIdentityProvider", () => {
  const C1 = { kind: "code", code: "c1" } as const;
  const failure = (kind: string) => ({ ok: false, error: { kind } });
  const account = (n: number): SignedInAccount => ({
    accountId: `${n}`,
    username: `cafe_${n}`,
    kind: "business",
  });
  const sharing = async (...accounts: SignedInAccount[]) => {
    const { codes, allow } = issuer();
    allow(...accounts);
    const provider = await providerOf(graphApi(codes));
    return provider.exchange("instagram", C1);
  };

  it("opens the dialog of Unified Login", async () => {
    const provider = await providerOf(() => {});
    const url = new URL(provider.authorizationUrl("instagram", "s&1"));
    expect(url.origin + url.pathname).toBe(
      "https://www.facebook.com/dialog/oauth",
    );
    expect(Object.fromEntries(url.searchParams)).toEqual({
      client_id: "123",
      config_id: "456",
      redirect_uri: CALLBACK,
      response_type: "code",
      state: "s&1",
    });
  });

  it("takes no account at all for no professional account", async () => {
    expect(await sharing()).toEqual(failure("NotProfessional"));
  });

  it("does not choose between several accounts", async () => {
    expect(await sharing(account(1), account(2))).toEqual(
      failure("SignInDenied"),
    );
    expect(logger.warn).toHaveBeenCalledExactlyOnceWith(expect.any(String), {
      kind: "SignInDenied",
      accounts: 2,
    });
  });

  it.each([
    ["an outage", 500, "<html>Oops</html>"],
    ["a limit", 400, { error: { type: "OAuthException", code: 4 } }],
    ["a wrong secret", 400, { error: { type: "OAuthException", code: 1 } }],
    ["another kind of failure", 400, { error: { type: "Other", code: 100 } }],
    ["an answer of another shape", 200, { token: "t" }],
  ])("does not blame the owner for %s", async (_, status, body) => {
    const provider = await providerOf((__, response) =>
      reply(response, status, body),
    );
    expect(await provider.exchange("instagram", C1)).toEqual(
      failure("ProviderUnavailable"),
    );
  });

  it.each([
    ["a failure", 400, badCode(33)],
    ["a name that is none", 200, { data: [{ id: "1", username: "a/b" }] }],
  ])("is unavailable when the accounts are %s", async (_, status, body) => {
    const provider = await providerOf(({ url = "" }, response) =>
      url.includes("/oauth/")
        ? reply(response, 200, { access_token: "owner-token" })
        : reply(response, status, body),
    );
    expect(await provider.exchange("instagram", C1)).toEqual(
      failure("ProviderUnavailable"),
    );
  });

  it("logs neither the secret, the code nor a token", async () => {
    const answers: RequestListener[] = [
      (_, response) => reply(response, 400, badCode(36007)),
      (request) => request.socket.destroy(),
      ({ url = "" }, response) =>
        url.includes("/oauth/")
          ? reply(response, 200, { access_token: "owner-token" })
          : reply(response, 403, { error: { code: 10 } }),
    ];
    for (const answer of answers) {
      const provider = await providerOf(answer);
      await provider.exchange("instagram", { kind: "code", code: "the-code" });
    }
    expect(logger.warn).toHaveBeenCalledTimes(3);
    expect(JSON.stringify(logger.warn.mock.calls)).not.toMatch(
      /app-secret|owner-token|the-code/,
    );
  });
});
