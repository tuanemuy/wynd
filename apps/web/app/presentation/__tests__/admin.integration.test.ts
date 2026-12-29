import { env } from "cloudflare:test";
import {
  email,
  member,
  repositories,
  unwrapVoid,
} from "@repo/core/adapters/d1/__tests__/fixtures";
import { addressStatements } from "@repo/core/adapters/d1/addressData";
import { createContainer } from "@repo/core/application/di/serverCloudflare";
import type { ServerEnv } from "@repo/core/application/di/serverEnv";
import type { LinkKey } from "@repo/core/domain/store/valueObject";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  addStore,
  beginSurvey,
  closeReport,
  loadListing,
  loadListings,
  loadSurveyAddress,
  loadSurveys,
  manageStore,
  stopSurvey,
} from "../admin";
import { sendReport } from "../storeReport";
import { withNewUser } from "../viewer";

const { cookies, address } = vi.hoisted(() => ({
  cookies: new Map<string, string>(),
  address: { value: "" },
}));
vi.mock("@tanstack/react-start/server", () => ({
  getCookie: (name: string) => cookies.get(name),
  setCookie: (name: string, value: string) => cookies.set(name, value),
  getRequestHeader: () => address.value,
}));

const container = createContainer(env as unknown as ServerEnv);
const URL = "https://admin-test.example";
const FACTS = {
  name: "喫茶 水音",
  address: "京都府京都市中京区木屋町通三条下る12",
  category: "cafe",
} as const;
let device = 0;

beforeEach(() => {
  cookies.clear();
  address.value = `203.0.113.${++device}`;
});

async function logInAs(role: "member" | "admin"): Promise<void> {
  const user = member(1, "a@example.com", { role });
  unwrapVoid(await repositories.users.insert(user));
  const { token, hash } = container.tokenGenerator.generate();
  await repositories.sessions.insert({
    tokenHash: hash,
    userId: user.id,
    createdAt: new Date(),
  });
  cookies.set("__Host-wynd-user", token);
}

async function addDraft(url: string): Promise<string> {
  const added = await addStore(container, url);
  if (added.kind !== "Created") throw new Error(added.kind);
  return added.storeId;
}

const knowAddress = () =>
  env.DB.batch(
    Array.from(
      addressStatements(["address,lat,lng", `${FACTS.address},35,135`]),
      (statement) => env.DB.prepare(statement),
    ),
  );

/** A listed store with an open report. */
async function addReportedStore() {
  const storeId = await addDraft(URL);
  await knowAddress();
  const registering = { action: "register", facts: FACTS } as const;
  expect(
    await manageStore(container, { ...registering, storeId, version: 1 }),
  ).toEqual({ kind: "Registered" });
  expect(await sendReport(container, { storeId, kind: "closed" })).toEqual({
    kind: "Accepted",
  });
  const listing = await loadListing(container, storeId);
  if (listing.kind !== "Found") throw new Error(listing.kind);
  const [report] = listing.reports;
  if (!report) throw new Error("No report");
  return { store: listing.store, report };
}

const AREA = { lat: 35, lng: 135, radiusMeters: 500 };

const everyEntry = (
  storeId: string,
  version: number,
  reportId: string,
  surveyId: string,
) => {
  const opened = { storeId, version };
  return [
    () => loadListings(container, { query: null, pages: 1 }),
    () => loadListings(container, { query: "水音", pages: 1 }),
    () => loadListing(container, storeId),
    () => addStore(container, "https://another.example"),
    () => closeReport(container, { reportId, how: "resolve" }),
    () => closeReport(container, { reportId, how: "dismiss" }),
    () =>
      manageStore(container, { ...opened, action: "register", facts: null }),
    () => manageStore(container, { ...opened, action: "review", facts: null }),
    () => manageStore(container, { ...opened, action: "edit", facts: FACTS }),
    () => manageStore(container, { ...opened, action: "reject" }),
    () => manageStore(container, { ...opened, action: "close" }),
    () => manageStore(container, { ...opened, action: "reopen" }),
    () => manageStore(container, { ...opened, action: "revoke" }),
    () => manageStore(container, { ...opened, action: "removeLink", url: URL }),
    () =>
      manageStore(container, {
        ...opened,
        action: "merge",
        targetId: "store-x",
        targetVersion: 1,
      }),
    () => loadSurveys(container),
    () => loadSurveyAddress(container, AREA),
    () => beginSurvey(container, AREA),
    () => stopSurvey(container, surveyId),
  ];
};

describe("the work of admins", () => {
  it.each([
    ["a visitor", async () => cookies.clear()],
    ["a guest", () => withNewUser(container, async () => {})],
    [
      "a member",
      async () => {
        await env.DB.prepare("UPDATE users SET role = 'member'").run();
      },
    ],
  ])("is refused to %s at every entry, and nothing changes", async (_, enter) => {
    await logInAs("admin");
    const { store, report } = await addReportedStore();
    const started = await beginSurvey(container, AREA);
    if (started.kind !== "Started") throw new Error(started.kind);
    const before = await repositories.stores.findById(store.id);
    const admin = cookies.get("__Host-wynd-user") ?? "";
    if (_ !== "a member") cookies.clear();
    await enter();

    for (const enterBy of everyEntry(
      store.id,
      store.version,
      report.id,
      started.surveyId,
    )) {
      expect(await enterBy()).toEqual({ kind: "Forbidden" });
    }

    expect(await repositories.stores.findById(store.id)).toEqual(before);
    expect(
      await repositories.stores.findByLinkKey(
        "website:another.example" as LinkKey,
      ),
    ).toBeNull();
    await env.DB.prepare("UPDATE users SET role = 'admin' WHERE email = ?")
      .bind(email("a@example.com"))
      .run();
    cookies.set("__Host-wynd-user", admin);
    expect(await loadListing(container, store.id)).toMatchObject({
      reports: [{ id: report.id }],
    });
    expect(await loadSurveys(container)).toMatchObject({
      surveys: [{ id: started.surveyId, status: "running" }],
    });
  });

  it("starts a survey in an area that is allowed, and stops it once", async () => {
    await logInAs("admin");
    expect(await beginSurvey(container, { ...AREA, radiusMeters: 99 })).toEqual(
      { kind: "InvalidArea" },
    );
    const started = await beginSurvey(container, AREA);
    if (started.kind !== "Started") throw new Error(started.kind);
    const { surveyId } = started;
    expect(await stopSurvey(container, surveyId)).toEqual({
      kind: "Cancelled",
    });
    expect(await stopSurvey(container, surveyId)).toEqual({
      kind: "NotRunning",
    });
    expect(await loadSurveys(container)).toMatchObject({
      kind: "Surveys",
      surveys: [
        {
          id: surveyId,
          area: { center: { lat: 35, lng: 135 }, radiusMeters: 500 },
          status: "cancelled",
        },
      ],
    });
  });

  it("tells the address near a point, and none of what is no point", async () => {
    await logInAs("admin");
    await env.DB.prepare(
      "INSERT INTO addresses (address, address_key, lat, lng) VALUES ('京都府京都市中京区木屋町三条1', 'a', 35, 135)",
    ).run();
    const kind = "SurveyAddress";
    expect(await loadSurveyAddress(container, { lat: 35, lng: 135 })).toEqual({
      kind,
      address: "京都府京都市中京区木屋町三条1",
    });
    for (const lng of [136, 180.1]) {
      expect(await loadSurveyAddress(container, { lat: 35, lng })).toEqual({
        kind,
        address: null,
      });
    }
  });

  it("runs each command on the store that is open", async () => {
    await logInAs("admin");
    const storeId = await addDraft(URL);
    const listing = async () => {
      const found = await loadListing(container, storeId);
      if (found.kind !== "Found") throw new Error(found.kind);
      return found.store;
    };
    const run = async (
      command: Record<string, unknown> & { action: string },
    ) => {
      const { version } = await listing();
      const result = await manageStore(container, {
        ...command,
        storeId,
        version,
      } as Parameters<typeof manageStore>[1]);
      return result.kind;
    };

    expect(await run({ action: "register", facts: null })).toBe("MissingFacts");
    expect(await run({ action: "edit", facts: FACTS })).toBe("AddressNotFound");
    await knowAddress();
    expect(await run({ action: "register", facts: FACTS })).toBe("Registered");
    expect(await listing()).toMatchObject({
      state: "listed",
      name: FACTS.name,
    });
    expect(await run({ action: "review", facts: null })).toBe(
      "NotAwaitingReview",
    );
    expect(await run({ action: "close" })).toBe("Closed");
    expect((await listing()).state).toBe("closed");
    expect(await run({ action: "reopen" })).toBe("Reopened");
    expect((await listing()).state).toBe("listed");
    expect(await run({ action: "revoke" })).toBe("NotRevocable");
    expect(await run({ action: "removeLink", url: URL })).toBe("NotRemovable");
    expect(await run({ action: "reject" })).toBe("Rejected");
    expect((await listing()).state).toBe("rejected");
  });

  it("closes a report once", async () => {
    await logInAs("admin");
    const { report } = await addReportedStore();
    const closing = { reportId: report.id, how: "dismiss" } as const;
    expect(await closeReport(container, closing)).toEqual({
      kind: "Dismissed",
    });
    expect(
      await closeReport(container, { ...closing, how: "resolve" }),
    ).toEqual({ kind: "AlreadyClosed" });
  });

  it("leads from a merged store to the one it became", async () => {
    await logInAs("admin");
    const { store } = await addReportedStore();
    const targetId = await addDraft("https://target.example");
    expect(
      await manageStore(container, {
        action: "merge",
        storeId: store.id,
        version: store.version,
        targetId,
        targetVersion: 1,
      }),
    ).toEqual({ kind: "Merged" });
    expect(await loadListing(container, store.id)).toMatchObject({
      kind: "Moved",
      store: { id: targetId },
    });
    expect(await loadListing(container, targetId)).toMatchObject({
      reports: [{ kind: "closed" }],
    });
    expect(await loadListing(container, "no-such-store")).toEqual({
      kind: "NotFound",
    });
  });

  it("shows as many pages of the queue as asked for", async () => {
    await logInAs("admin");
    for (let n = 0; n < 51; n++) {
      await addStore(container, `https://queue-${n}.example`);
    }
    const load = async (pages: number) => {
      const listings = await loadListings(container, { query: null, pages });
      if (listings.kind !== "Queue") throw new Error(listings.kind);
      return listings.stores;
    };
    const first = await load(1);
    expect(first).toMatchObject({ hasMore: true });
    expect(first.items).toHaveLength(50);
    const both = await load(2);
    expect(both).toMatchObject({ hasMore: false });
    expect(new Set(both.items.map(({ id }) => id)).size).toBe(51);
    expect((await load(3)).items).toHaveLength(51);
  });
});

it("takes no more reports than an address may send", async () => {
  await logInAs("admin");
  const { store } = await addReportedStore();
  cookies.clear();
  address.value = "203.0.113.200";
  const send = () =>
    sendReport(container, { storeId: store.id, kind: "wrongInfo" });
  // The limit of `vitest.config.integration.ts`.
  expect(await send()).toEqual({ kind: "Accepted" });
  expect(await send()).toEqual({ kind: "Accepted" });
  expect(await send()).toEqual({ kind: "TooManyReports" });
  const { reports } = await repositories.reports.listOpen(null, 10);
  expect(reports).toHaveLength(3);
  // Nor does a report make a user of a visitor.
  expect(cookies.size).toBe(0);
});
