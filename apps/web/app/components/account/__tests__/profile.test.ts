import type { MySave } from "@repo/core/application/bookmark/listMySaves";
import { expect, it } from "vitest";
import { profileOf } from "../profile";

const save = (
  address: string | null,
  visitCount = 0,
  memo: string | null = null,
) => ({ visitCount, memo, store: { address } }) as unknown as MySave;

const NAKAGYO = "京都府京都市中京区木屋町通三条下る12";

it("counts what the account holds", () => {
  const saves = [save(NAKAGYO, 3, "窓際"), save(null, 2), save(NAKAGYO)];
  expect(profileOf("a@example.com", saves)).toEqual({
    email: "a@example.com",
    saveCount: 3,
    visitCount: 5,
    memoCount: 1,
    area: "京都市中京区",
  });
});

it.each([
  ["no saves", []],
  ["no address", [save(null)]],
  ["more than one area", [save(NAKAGYO), save("東京都渋谷区道玄坂1-2-3")]],
  ["an address without an area", [save(NAKAGYO), save("Kyoto")]],
])("names no area with %s", (_, saves) => {
  expect(profileOf("a@example.com", saves).area).toBeNull();
});
