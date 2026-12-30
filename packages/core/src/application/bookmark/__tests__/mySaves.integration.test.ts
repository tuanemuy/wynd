import {
  CLOSED,
  draftStore,
  imageKey,
  instagram,
  LISTED,
  mergedStore,
  ownership,
  place,
  point,
  publishedStore,
  save,
  storeId,
  storeName,
  unwrap,
  userId,
  WITHDRAWN,
  website,
} from "@repo/core/adapters/d1/__tests__/fixtures";
import type { Category } from "@repo/core/domain/store/valueObject";
import { Address, StoreProfile } from "@repo/core/domain/store/valueObject";
import { describe, expect, it } from "vitest";
import { A1, BY_ADMIN } from "../../__tests__/actors";
import { closeStore } from "../../store/closeStore";
import { rejectStore } from "../../store/rejectStore";
import { getMySave } from "../getMySave";
import { listMySaves } from "../listMySaves";
import { listMyVisits } from "../listMyVisits";
import {
  change,
  container,
  S1,
  seed,
  TERRACE,
  U1,
  V1,
  visitAt,
} from "./records";

const list = (categories: readonly Category[] | null = null) =>
  listMySaves({ container: container(), input: { userId: U1, categories } });
const ids = (saves: Awaited<ReturnType<typeof list>>) =>
  saves.map((each) => each.storeId);

const L1 = point(35.7265, 139.7663);
const hinata = publishedStore(1, "喫茶ひなた", {
  links: [instagram("hinata_cafe"), website("hinata.example")],
  category: "cafe",
  place: {
    address: unwrap(Address.parse("東京都台東区谷中1-2-3")),
    location: L1,
  },
  profile: unwrap(StoreProfile.create({ iconKey: imageKey("K1"), bio: null })),
});

describe("listMySaves", () => {
  it("TC-bookmark-listMySaves-01 lists the saves with their stores, newest first", async () => {
    await seed(
      [hinata, publishedStore(2), publishedStore(3)],
      [
        save(1, 1, {
          savedAt: new Date("2026-04-01T09:00Z"),
          visits: [
            visitAt("a", "2026-04-02T09:00Z"),
            visitAt("b", "2026-04-03T09:00Z"),
          ],
          memo: TERRACE,
        }),
        save(1, 2, { savedAt: new Date("2026-04-05T09:00Z") }),
        save(2, 3),
      ],
    );
    const [second, first, ...rest] = await list();
    expect(rest).toEqual([]);
    expect(second).toMatchObject({
      storeId: storeId(2),
      visitCount: 0,
      store: { iconUrl: null },
    });
    expect(first).toEqual({
      storeId: S1,
      savedAt: new Date("2026-04-01T09:00Z"),
      visitCount: 2,
      memo: "テラス席",
      store: {
        name: "喫茶ひなた",
        category: "cafe",
        link: "https://instagram.com/hinata_cafe",
        address: "東京都台東区谷中1-2-3",
        location: L1,
        iconUrl: container().images.publicUrl(imageKey("K1")),
        photoUrl: null,
        verified: false,
        status: "listed",
      },
    });
  });

  it("TC-bookmark-listMySaves-02 keeps the stores that are not public", async () => {
    const all = [1, 2, 3, 4, 5];
    await seed(
      all.map((n) => publishedStore(n)),
      all.map((n) => save(1, n)),
    );
    const input = { manager: BY_ADMIN, storeId: S1, version: 1 };
    expect(await closeStore({ container: container(), input })).toEqual({
      kind: "Closed",
    });
    await change(publishedStore(2, "Luna", {}, WITHDRAWN));
    await change(draftStore(3));
    await change(draftStore(4, { kind: "awaitingAddress" }, { name: null }));
    const rejected = { admin: A1, storeId: storeId(5), version: 1 };
    expect(
      await rejectStore({ container: container(), input: rejected }),
    ).toEqual({ kind: "Rejected" });
    const saves = await list();
    expect(ids(saves)).toEqual(all.map(storeId));
    expect(saves.map(({ store }) => store.status)).toEqual([
      "closed",
      "withdrawn",
      "awaiting",
      "awaiting",
      "rejected",
    ]);
    expect(saves[2]?.store.address).toBe(place().address);
    expect(saves[3]?.store).toMatchObject({
      name: null,
      address: null,
      location: null,
    });
  });

  it("TC-bookmark-listMySaves-03 narrows the saves by category", async () => {
    const categories = ["cafe", "bar", "food"] as const;
    await seed(
      categories.map((category, i) =>
        publishedStore(i + 1, "Luna", { category }),
      ),
      [save(1, 1), save(1, 2), save(1, 3)],
    );
    expect(ids(await list(["cafe", "food"]))).toEqual([S1, storeId(3)]);
    expect(await list([])).toEqual([]);
  });

  it("has the photo of the owner, and nothing for a user without saves", async () => {
    const owned = {
      ...LISTED,
      status: { kind: "listed", review: "settled" },
      ownership: { ...ownership("store1"), photoKey: imageKey("P1") },
    } as const;
    await seed([publishedStore(1, "Luna", {}, owned)], [save(1, 1)]);
    expect((await list())[0]?.store.photoUrl).toBe(
      container().images.publicUrl(imageKey("P1")),
    );
    const input = { userId: userId(2), categories: null };
    expect(await listMySaves({ container: container(), input })).toEqual([]);
  });

  it("leaves out a save whose store is merged while it reads", async () => {
    await seed([publishedStore(2), mergedStore(1, 2)], [save(1, 1)]);
    expect(await list()).toEqual([]);
  });
});

describe("listMyVisits", () => {
  const run = () =>
    listMyVisits({ container: container(), input: { userId: U1 } });

  it("TC-bookmark-listMyVisits-01 lists the visits of all stores, newest first", async () => {
    const komugi = { links: [website("komugi.example")] };
    await seed(
      [
        hinata,
        publishedStore(2, "パン屋こむぎ", komugi, CLOSED),
        publishedStore(3),
      ],
      [
        save(1, 1, {
          visits: [
            visitAt("V1", "2026-04-02T19:00Z"),
            visitAt("V3", "2026-04-20T12:00Z"),
          ],
        }),
        save(1, 2, { visits: [visitAt("V2", "2026-04-10T18:00Z")] }),
        save(1, 3),
        save(2, 1, { visits: [visitAt("V4", "2026-04-11T18:00Z")] }),
      ],
    );
    const visits = await run();
    expect(
      visits.map(({ visitId, visitedAt, store }) => [
        visitId,
        visitedAt.toISOString().slice(0, 16),
        store.id,
        store.name,
        store.link,
        store.isPublic,
      ]),
    ).toEqual([
      [
        "V3",
        "2026-04-20T12:00",
        S1,
        "喫茶ひなた",
        "https://instagram.com/hinata_cafe",
        true,
      ],
      [
        "V2",
        "2026-04-10T18:00",
        storeId(2),
        "パン屋こむぎ",
        "https://komugi.example",
        true,
      ],
      [
        "V1",
        "2026-04-02T19:00",
        S1,
        "喫茶ひなた",
        "https://instagram.com/hinata_cafe",
        true,
      ],
    ]);
  });

  it("TC-bookmark-listMyVisits-02 has the visits to a store that is not public", async () => {
    const links = [instagram("no_place_shop")] as const;
    await seed(
      [draftStore(1, { kind: "awaitingAddress" }, { name: null, links })],
      [save(1, 1, { visits: [visitAt("V1", "2026-04-02T19:00Z")] })],
    );
    expect(await run()).toMatchObject([
      {
        visitId: V1,
        store: {
          id: S1,
          name: null,
          link: "https://instagram.com/no_place_shop",
          isPublic: false,
        },
      },
    ]);
  });
});

describe("getMySave", () => {
  const run = (store = S1) =>
    getMySave({
      container: container(),
      input: { userId: U1, storeId: store },
    });

  it("TC-bookmark-getMySave-01 returns the save of a listed store", async () => {
    const saved = save(1, 1, { memo: TERRACE });
    await seed([publishedStore(1)], [saved]);
    expect(await run()).toEqual({
      kind: "Saved",
      save: saved,
      status: "listed",
    });
  });

  it("TC-bookmark-getMySave-02 returns the save of a store without an address", async () => {
    const saved = save(1, 2, { visits: [visitAt("V1", "2026-04-02T19:00Z")] });
    await seed(
      [draftStore(2, { kind: "awaitingAddress" }, { name: storeName("Luna") })],
      [saved],
    );
    expect(await run(storeId(2))).toEqual({
      kind: "Saved",
      save: saved,
      status: "awaiting",
    });
  });

  it("TC-bookmark-getMySave-04 tells that the store is not saved", async () => {
    await seed([publishedStore(1)], [save(2, 1)]);
    expect(await run()).toEqual({ kind: "NotSaved" });
  });

  it("TC-bookmark-getMySave-05 tells the same of an unknown store", async () => {
    await seed([]);
    expect(await run(storeId(9))).toEqual({ kind: "NotSaved" });
  });

  it("follows a merged store", async () => {
    await seed([publishedStore(2), mergedStore(1, 2)], [save(1, 2)]);
    expect(await run()).toMatchObject({
      kind: "Saved",
      save: { storeId: storeId(2) },
    });
  });
});
