import {
  mergedStore,
  publishedStore,
  save,
  storeId,
  WITHDRAWN,
} from "@repo/core/adapters/d1/__tests__/fixtures";
import { describe, expect, it } from "vitest";
import { unsaveStore } from "../unsaveStore";
import {
  container,
  counts,
  find,
  S1,
  seed,
  TERRACE,
  U1,
  visitAt,
} from "./records";

const run = () =>
  unsaveStore({
    container: container(),
    input: { userId: U1, storeId: S1 },
  });

const visits = [
  visitAt("a", "2026-04-02T09:00Z"),
  visitAt("b", "2026-04-03T09:00Z"),
];

describe("unsaveStore", () => {
  it("TC-bookmark-unsaveStore-01 deletes the save with its visits and memo", async () => {
    await seed(
      [publishedStore(1)],
      [
        save(1, 1, { visits, memo: TERRACE }),
        save(2, 1, { visits: [visitAt("c", "2026-04-02T09:00Z")] }),
        save(3, 1),
      ],
    );
    expect(await counts()).toEqual({ saved: 3, visited: 2 });
    expect(await run()).toEqual({ kind: "Unsaved" });
    expect(await find()).toBeNull();
    expect(await counts()).toEqual({ saved: 2, visited: 1 });
  });

  it("TC-bookmark-unsaveStore-02 tells that the store was not saved", async () => {
    await seed([publishedStore(1)], [save(2, 1)]);
    expect(await run()).toEqual({ kind: "NotSaved" });
    expect(await counts()).toEqual({ saved: 1, visited: 0 });
  });

  it("follows a merged store, and works for a withdrawn one", async () => {
    await seed(
      [publishedStore(2, "Luna", {}, WITHDRAWN), mergedStore(1, 2)],
      [save(1, 2)],
    );
    expect(await run()).toEqual({ kind: "Unsaved" });
    expect(await find(U1, storeId(2))).toBeNull();
  });

  it("tells that a store does not exist", async () => {
    await seed([]);
    expect(await run()).toEqual({ kind: "NotSaved" });
  });
});
