import type { MySave } from "@repo/core/application/bookmark/listMySaves";

/** A saved store that is listed. Pass only what the test is about. */
export const mySave = (
  storeId: string,
  store: Partial<MySave["store"]> = {},
  save: Partial<Omit<MySave, "store">> = {},
): MySave => ({
  storeId: storeId as MySave["storeId"],
  savedAt: new Date("2026-12-12T00:00:00.000Z"),
  visitCount: 0,
  memo: null,
  ...save,
  store: {
    name: storeId,
    category: "cafe",
    link: `https://www.instagram.com/${storeId}/`,
    address: "京都府京都市中京区木屋町三条1",
    location: null,
    iconUrl: null,
    photoUrl: null,
    status: "listed",
    ...store,
  },
});
