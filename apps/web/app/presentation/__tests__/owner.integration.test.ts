import { env } from "cloudflare:test";
import { addressStatements } from "@repo/core/adapters/d1/addressData";
import { createContainer } from "@repo/core/application/di/serverCloudflare";
import type { ServerEnv } from "@repo/core/application/di/serverEnv";
import type { SampleSignInAnswer } from "@repo/core/application/ports/sampleSignIn";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { OwnerCommand } from "@/components/owner/schema";
import {
  leaveForSignIn,
  loadOwnerPage,
  returnFromSignIn,
  runOwnerCommand,
  uploadPhoto,
} from "../owner";

const { cookies, address, setCookie } = vi.hoisted(() => ({
  cookies: new Map<string, string>(),
  address: { value: "" },
  setCookie: vi.fn(),
}));
vi.mock("@tanstack/react-start/server", () => ({
  getCookie: (name: string) => cookies.get(name),
  setCookie: (name: string, value: string, options: object) => {
    cookies.set(name, value);
    setCookie(name, value, options);
  },
  getRequestHeader: () => address.value,
}));

const container = createContainer(env as unknown as ServerEnv);
const SESSION = "__Host-wynd-owner";
const STATE = "__Host-wynd-owner-state";
const FACTS = {
  name: "喫茶 水音",
  address: "京都府京都市中京区木屋町通三条下る12",
  category: "cafe",
} as const;
const PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0,
]);
let device = 0;

beforeEach(async () => {
  cookies.clear();
  setCookie.mockClear();
  address.value = `192.0.2.${++device}`;
  await env.DB.batch(
    Array.from(
      addressStatements(["address,lat,lng", `${FACTS.address},35,135`]),
      (statement) => env.DB.prepare(statement),
    ),
  );
});

const account = (handle: string, accountId = handle) => ({
  accountId,
  handle,
  professional: true,
});
const allow = (handle: string, accountId?: string): SampleSignInAnswer => ({
  kind: "allow",
  account: account(handle, accountId),
});

/** Goes to the social service, and comes back with its answer. */
async function signIn(answer: SampleSignInAnswer) {
  const url = new URL(leaveForSignIn(container));
  const state = url.searchParams.get("state") ?? "";
  const back = container.sampleSignIn?.answer(state, answer) ?? "";
  return returnFromSignIn(container, new URL(back).searchParams);
}
const run = (command: OwnerCommand) => runOwnerCommand(container, command);
const load = (storeId: string | null = null) =>
  loadOwnerPage(container, storeId);

/** Signs in as an owner who has a store. */
async function ownStore(handle: string) {
  expect(await signIn(allow(handle))).toBeNull();
  expect(await run({ action: "register", facts: FACTS })).toMatchObject({
    kind: "Registered",
  });
  return opened();
}
async function opened() {
  const page = await load();
  if (page.kind !== "Owned") throw new Error(page.kind);
  return page.store;
}

describe("the sign-in of an owner", () => {
  it("keeps the state of the way out for a short time only", async () => {
    const url = new URL(leaveForSignIn(container));
    expect(setCookie.mock.calls).toEqual([
      [
        STATE,
        url.searchParams.get("state"),
        {
          httpOnly: true,
          secure: true,
          sameSite: "lax",
          path: "/",
          maxAge: 1800,
        },
      ],
    ]);
  });

  it("keeps the owner for as long as the session lasts", async () => {
    expect(await signIn(allow("a.example"))).toBeNull();
    expect(setCookie.mock.calls.slice(1)).toEqual([
      [STATE, "", expect.objectContaining({ maxAge: 0 })],
      [
        SESSION,
        expect.stringMatching(/^[\w-]{43}$/),
        {
          httpOnly: true,
          secure: true,
          sameSite: "lax",
          path: "/",
          maxAge: 43200,
        },
      ],
    ]);
    expect(await load()).toMatchObject({
      kind: "Unregistered",
      handle: "a.example",
      registration: { iconUrl: null },
    });
  });

  it("refuses the way back that another device left for", async () => {
    const other = new URL(leaveForSignIn(container)).searchParams.get("state");
    const back = container.sampleSignIn?.answer(other ?? "", allow("a")) ?? "";
    const query = new URL(back).searchParams;
    for (const state of [undefined, "", "another"]) {
      if (state === undefined) cookies.delete(STATE);
      else cookies.set(STATE, state);
      address.value = `192.0.2.${++device}`;
      expect(await returnFromSignIn(container, query)).toBe("canceled");
    }
    expect(cookies.has(SESSION)).toBe(false);
  });

  it("takes a way back once", async () => {
    const state = new URL(leaveForSignIn(container)).searchParams.get("state");
    const back = container.sampleSignIn?.answer(state ?? "", allow("a")) ?? "";
    const query = new URL(back).searchParams;
    expect(await returnFromSignIn(container, query)).toBeNull();
    expect(await returnFromSignIn(container, query)).toBe("canceled");
  });

  it.each([
    [{ kind: "cancel" }, "canceled"],
    [{ kind: "refusePersonal" }, "personal"],
    [
      { kind: "allow", account: { ...account("p"), professional: false } },
      "personal",
    ],
    [{ kind: "outage" }, "unavailable"],
  ] as const)("tells why %o ended it", async (answer, failure) => {
    expect(await signIn(answer)).toBe(failure);
    expect(cookies.has(SESSION)).toBe(false);
    expect((await load()).kind).toBe("SignedOut");
  });

  it("keeps the earlier session when another sign-in fails", async () => {
    await signIn(allow("a.example"));
    expect(await signIn({ kind: "cancel" })).toBe("canceled");
    expect(await load()).toMatchObject({ handle: "a.example" });
  });

  it("is refused for an address that comes back too often", async () => {
    await signIn({ kind: "cancel" });
    await signIn({ kind: "cancel" });
    expect(await signIn(allow("a"))).toBe("unavailable");
    expect(cookies.has(SESSION)).toBe(false);
  });

  it("does not use a code that comes with an error", async () => {
    const state = new URL(leaveForSignIn(container)).searchParams.get("state");
    const back = container.sampleSignIn?.answer(state ?? "", allow("a")) ?? "";
    const query = new URL(back).searchParams;
    query.set("error", "access_denied");
    expect(await returnFromSignIn(container, query)).toBe("canceled");
    expect(cookies.has(SESSION)).toBe(false);
  });

  it("verifies the store of the account at once", async () => {
    const { id, version } = await ownStore("back.example");
    await run({ action: "unverify", storeId: id, version });
    expect(await signIn(allow("back.example"))).toBeNull();
    expect((await opened()).verified).toBe(true);
  });

  it("treats a way back without an answer as canceled", async () => {
    const state = new URL(leaveForSignIn(container)).searchParams.get("state");
    const query = new URLSearchParams({ state: state ?? "" });
    expect(await returnFromSignIn(container, query)).toBe("canceled");
  });
});

describe("the screen of an owner", () => {
  it("shows the store whose page led there, as long as it is public", async () => {
    const { id, version } = await ownStore("shown.example");
    cookies.clear();
    expect(await load()).toEqual({ kind: "SignedOut", store: null });
    expect(await load("unknown")).toEqual({ kind: "SignedOut", store: null });
    expect(await load(id)).toEqual({
      kind: "SignedOut",
      store: {
        ...FACTS,
        location: { lat: 35, lng: 135 },
        iconUrl: null,
        photoUrl: null,
      },
    });
    await signIn(allow("shown.example"));
    await run({ action: "withdraw", storeId: id, version });
    cookies.clear();
    expect(await load(id)).toEqual({ kind: "SignedOut", store: null });
  });

  it("tells an owner that another account verified the store", async () => {
    const { id } = await ownStore("taken.example");
    await signIn(allow("taken.example", "another"));
    expect(await load()).toEqual({
      kind: "NotClaimable",
      handle: "taken.example",
      storeId: id,
    });
  });

  it("offers a store again that is no longer verified", async () => {
    const { id, version } = await ownStore("again.example");
    const target = { storeId: id, version };
    expect(await run({ action: "unverify", ...target })).toEqual({
      kind: "Released",
    });
    expect(await load()).toMatchObject({
      kind: "Claimable",
      store: { name: FACTS.name },
    });
    expect(await run({ action: "verify" })).toMatchObject({ kind: "Verified" });
    expect((await opened()).verified).toBe(true);
  });

  it("knows that a store to verify was withdrawn", async () => {
    const { id, version } = await ownStore("hidden.example");
    await run({ action: "withdraw", storeId: id, version });
    const target = { storeId: id, version: version + 1 };
    await run({ action: "unverify", ...target });
    expect(await load()).toEqual({
      kind: "Claimable",
      handle: "hidden.example",
      store: null,
    });
  });
});

describe("the work of an owner", () => {
  const photo = new Blob([PNG], { type: "image/png" });

  it("changes the store that is open", async () => {
    const { id, version } = await ownStore("work.example");
    const target = (offset: number) => ({
      storeId: id,
      version: version + offset,
    });
    const steps: [OwnerCommand, string][] = [
      [{ action: "close", ...target(0) }, "Closed"],
      [{ action: "reopen", ...target(1) }, "Reopened"],
      [{ action: "withdraw", ...target(2) }, "Withdrawn"],
      [{ action: "restore", ...target(3) }, "Restored"],
      [
        { action: "edit", ...target(4), facts: { ...FACTS, name: "水音" } },
        "Updated",
      ],
    ];
    for (const [command, kind] of steps) {
      expect(await run(command)).toEqual({ kind });
    }
    expect(await uploadPhoto(container, { ...target(5), photo })).toEqual({
      kind: "Updated",
    });
    expect(await opened()).toMatchObject({
      name: "水音",
      photoUrl: expect.any(String),
    });
    expect(await run({ action: "removePhoto", ...target(6) })).toEqual({
      kind: "Updated",
    });
    expect((await opened()).photoUrl).toBeNull();
  });

  it.each([
    ["text", new Blob(["hello"], { type: "image/png" })],
    ["an image of another type", new Blob([PNG], { type: "image/jpeg" })],
    ["nothing", new Blob([], { type: "image/png" })],
    [
      "more than the largest image",
      new Blob([PNG, new Uint8Array(10 * 2 ** 20)], { type: "image/png" }),
    ],
  ])("refuses a photo that is %s", async (_, wrong) => {
    const { id, version } = await ownStore("photo.example");
    expect(
      await uploadPhoto(container, { storeId: id, version, photo: wrong }),
    ).toEqual({ kind: "InvalidImage" });
    expect((await opened()).version).toBe(version);
  });

  it("is open to nobody else", async () => {
    const { id, version } = await ownStore("mine.example");
    const target = { storeId: id, version };
    const actions = [
      "close",
      "reopen",
      "withdraw",
      "restore",
      "unverify",
      "removePhoto",
    ] as const;
    const everyWay = (kind: string) =>
      Promise.all([
        ...actions.map(async (action) =>
          expect(await run({ action, ...target }), action).toEqual({ kind }),
        ),
        (async () =>
          expect(
            await run({ action: "edit", ...target, facts: FACTS }),
          ).toEqual({ kind }))(),
        (async () =>
          expect(await uploadPhoto(container, { ...target, photo })).toEqual({
            kind,
          }))(),
      ]);

    await signIn(allow("other.example"));
    await everyWay("Forbidden");
    cookies.clear();
    await everyWay("SignedOut");
    expect(await run({ action: "verify" })).toEqual({ kind: "SignedOut" });
    expect(await run({ action: "register", facts: FACTS })).toEqual({
      kind: "SignedOut",
    });
    cookies.set(SESSION, "made-up");
    await everyWay("SignedOut");
  });
});
