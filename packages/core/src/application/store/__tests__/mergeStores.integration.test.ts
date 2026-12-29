import {
  AWAITING_REVIEW,
  addStore,
  draftStore,
  guest,
  I1,
  imageKey,
  instagram,
  memo,
  mergedStore,
  ownership,
  placeRef,
  publishedStore,
  repositories,
  save,
  storeId,
  storeName,
  unwrap,
  unwrapVoid,
  userId,
  visit,
} from "@repo/core/adapters/d1/__tests__/fixtures";
import type { Save } from "@repo/core/domain/bookmark/entity";
import type { Store } from "@repo/core/domain/store/entity";
import { StoreProfile } from "@repo/core/domain/store/valueObject";
import { beforeEach, describe, expect, it } from "vitest";
import { A1 } from "../../__tests__/actors";
import { container } from "../../__tests__/container";
import { mergeStores } from "../mergeStores";
import { addAt, stored } from "./world";

const [S1, S2, S3, S0] = [1, 2, 3, 4].map(storeId) as [
  ReturnType<typeof storeId>,
  ReturnType<typeof storeId>,
  ReturnType<typeof storeId>,
  ReturnType<typeof storeId>,
];
const [U1, U2] = [userId(1), userId(2)];
const { saves, stores } = repositories;

const merge = (
  sourceVersion: number,
  targetVersion: number,
  [sourceId, targetId] = [S1, S2],
) =>
  mergeStores({
    container,
    input: { admin: A1, sourceId, sourceVersion, targetId, targetVersion },
  });
const add = async (...given: Save[]) => {
  for (const each of given) unwrapVoid(await saves.insert(each));
};
const hinata = { name: storeName("喫茶ひなた") };

describe("mergeStores", () => {
  beforeEach(async () => {
    for (const n of [1, 2])
      unwrapVoid(await repositories.users.insert(guest(n)));
  });

  it("TC-store-mergeStores-01 moves the links and the saves of a duplicate", async () => {
    const [first, second] = [
      instagram("hinata_cafe"),
      instagram("hinata_cafe_2"),
    ];
    const K1 = imageKey("K1");
    const I2 = { ...I1, accountId: "222" };
    const profile = unwrap(StoreProfile.create({ iconKey: K1, bio: null }));
    await addAt(
      publishedStore(1, "Luna", { links: [second], profile }, AWAITING_REVIEW),
      3,
    );
    const target = await addAt(
      publishedStore(
        2,
        "Luna",
        { links: [first] },
        {
          status: { kind: "listed", review: "settled" },
          ownership: ownership("hinata_cafe", I2),
        },
      ),
      5,
    );
    const S = save(1, 1, {
      savedAt: new Date("2026-04-01T09:00Z"),
      visits: [visit("V1", "11:00")],
      memo: memo("テラス席"),
    });
    await add(S, save(2, 2));

    expect(await merge(3, 5)).toEqual({ kind: "Merged" });
    expect(await stored(S1)).toMatchObject({ kind: "merged", mergedInto: S2 });
    const kept = { ...target, links: [first, second], profile, version: 6 };
    expect(await stored(S2)).toEqual(kept);
    expect(await stores.findByLinkKey(second.key)).toEqual(kept);
    expect(await saves.find(U1, S2)).toEqual({ ...S, storeId: S2 });
    expect(await saves.find(U1, S1)).toBeNull();
    expect(await saves.countByStore(S2)).toEqual({ saved: 2, visited: 1 });
    expect(await saves.countByStore(S1)).toEqual({ saved: 0, visited: 0 });
    expect(await stores.isImageReferenced(K1)).toBe(true);
  });

  it("TC-store-mergeStores-02 lists the store that both savers wait for", async () => {
    await addStore(draftStore(1, { kind: "awaitingAddress" }));
    await addAt(draftStore(2, undefined, hinata), 2);
    await add(save(1, 1), save(2, 2));
    expect(await merge(1, 2)).toEqual({ kind: "Merged" });
    expect(await stored(S2)).toMatchObject({
      kind: "published",
      ...AWAITING_REVIEW,
    });
    expect(await saves.countByStore(S2)).toEqual({ saved: 2, visited: 0 });
  });

  const expectUnchanged = async (...given: Store[]) => {
    for (const store of given) expect(await stored(store.id)).toEqual(store);
  };

  it("TC-store-mergeStores-03 merges no store into itself", async () => {
    const store = await addStore(publishedStore(1));
    expect(await merge(1, 1, [S1, S1])).toEqual({ kind: "NotMergeable" });
    await expectUnchanged(store);
  });

  it("TC-store-mergeStores-04 finds no target that was merged itself", async () => {
    const all = [
      await addStore(publishedStore(1)),
      await addStore(publishedStore(3)),
      await addAt(mergedStore(2, 3), 2),
    ];
    expect(await merge(1, 2)).toEqual({ kind: "TargetNotFound" });
    await expectUnchanged(...all);
  });

  it("TC-store-mergeStores-05 lists the store that a favored duplicate completes", async () => {
    const P1 = placeRef("P1");
    await addAt(publishedStore(1, "Luna", { placeRef: P1, favored: true }), 2);
    await addStore(draftStore(2, undefined, hinata));
    expect(await merge(2, 1)).toEqual({ kind: "Merged" });
    expect(await stored(S2)).toMatchObject({
      placeRef: P1,
      favored: true,
      kind: "published",
      ...AWAITING_REVIEW,
    });
  });

  it("TC-store-mergeStores-06 redirects what was merged into the duplicate", async () => {
    await addStore(publishedStore(1));
    await addStore(publishedStore(2));
    await addStore(mergedStore(4, 1));
    expect(await merge(1, 1)).toEqual({ kind: "Merged" });
    expect(await stored(S0)).toMatchObject({ kind: "merged", mergedInto: S2 });
    expect([...(await stores.listMergedInto(S2))].sort()).toEqual([S1, S0]);
    expect(await stores.listMergedInto(S1)).toEqual([]);
  });

  it("TC-store-mergeStores-07 keeps a verified duplicate", async () => {
    const all = [
      await addStore(
        publishedStore(
          1,
          "Luna",
          { links: [instagram("a")] },
          {
            status: { kind: "listed", review: "settled" },
            ownership: ownership("a"),
          },
        ),
      ),
      await addStore(publishedStore(2)),
    ];
    await add(save(1, 1));
    expect(await merge(1, 1)).toEqual({ kind: "NotMergeable" });
    await expectUnchanged(...all);
    expect(await saves.find(U1, S1)).not.toBeNull();
  });

  it.each([
    ["the duplicate", 2, 1],
    ["the store that stays", 1, 2],
  ])("tells that someone changed %s", async (_, source, target) => {
    const all = [
      await addStore(publishedStore(1)),
      await addStore(publishedStore(2)),
    ];
    expect(await merge(source, target)).toEqual({ kind: "VersionConflict" });
    await expectUnchanged(...all);
  });

  it("finds no unknown store", async () => {
    await addStore(publishedStore(2));
    expect(await merge(1, 1)).toEqual({ kind: "NotFound" });
    expect(await merge(1, 1, [S2, S3])).toEqual({ kind: "TargetNotFound" });
  });

  it("joins the saves of someone who saved both", async () => {
    await addStore(publishedStore(1));
    await addStore(publishedStore(2));
    await add(save(2, 1, { memo: memo("窓際") }), save(2, 2));
    expect(await merge(1, 1)).toEqual({ kind: "Merged" });
    expect(await saves.find(U2, S2)).toMatchObject({ memo: "窓際" });
    expect(await saves.countByStore(S2)).toEqual({ saved: 1, visited: 0 });
  });

  it("merges two duplicates of one store at once", async () => {
    await addStore(publishedStore(1));
    await addStore(publishedStore(2));
    await addStore(publishedStore(3));
    const results = await Promise.all([merge(1, 1), merge(1, 1, [S3, S2])]);
    const kinds = results.map(({ kind }) => kind).sort();
    expect(kinds).toEqual(["Merged", "VersionConflict"]);
    expect(await stores.listMergedInto(S2)).toHaveLength(1);
  });
});
