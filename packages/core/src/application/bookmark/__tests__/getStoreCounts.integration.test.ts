import {
  addStore,
  guest,
  member,
  mergedStore,
  publishedStore,
  repositories,
  save,
  storeId,
  unwrapVoid,
  visit,
} from "@repo/core/adapters/d1/__tests__/fixtures";
import { describe, expect, it } from "vitest";
import { container } from "../../__tests__/container";
import { getStoreCounts } from "../getStoreCounts";

const get = (n: number) =>
  getStoreCounts({ container, input: { storeId: storeId(n) } });

const seed = async () => {
  await addStore(publishedStore(1));
  await addStore(publishedStore(2));
  for (const user of [member(1, "u1@example.com"), guest(2), guest(3)]) {
    unwrapVoid(await repositories.users.insert(user));
  }
  for (const each of [
    save(1, 1, { visits: [visit("v1", "11:00"), visit("v2", "12:00")] }),
    save(2, 1, { visits: [visit("v3", "11:00")] }),
    save(3, 1),
    save(1, 2),
  ]) {
    unwrapVoid(await repositories.saves.insert(each));
  }
};

describe("getStoreCounts", () => {
  it("TC-bookmark-getStoreCounts-01 counts the savers and the visitors", async () => {
    await seed();
    expect(await get(1)).toEqual({
      kind: "Counts",
      counts: { saved: 3, visited: 2 },
    });
  });

  it("counts for the current store of a merged one", async () => {
    await seed();
    await addStore(mergedStore(4, 1));
    expect(await get(4)).toEqual({
      kind: "Counts",
      counts: { saved: 3, visited: 2 },
    });
  });

  it("finds no store by an unknown id", async () => {
    expect(await get(9)).toEqual({ kind: "NotFound" });
  });
});
