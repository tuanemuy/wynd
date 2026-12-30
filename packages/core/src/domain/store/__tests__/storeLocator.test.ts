import { StoreId } from "@repo/core/domain/shared/id";
import { describe, expect, it } from "vitest";
import type { Store } from "../entity";
import { StoreLocator } from "../storeLocator";

const id = (raw: string) => StoreId.create(raw);
const live = { kind: "draft", id: id("live") } as Store;
const merged = (from: string, into: string): Store => ({
  kind: "merged",
  id: id(from),
  mergedInto: id(into),
  version: 1,
});

const current = (raw: string, ...stored: Store[]) =>
  StoreLocator.current(
    { findById: async (each) => stored.find((s) => s.id === each) ?? null },
    id(raw),
  );

describe("StoreLocator.current", () => {
  it("finds a store that is not merged", async () => {
    expect(await current("live", live)).toEqual({
      kind: "found",
      store: live,
      redirected: false,
    });
  });

  it("follows a merged store", async () => {
    expect(await current("a", live, merged("a", "live"))).toEqual({
      kind: "found",
      store: live,
      redirected: true,
    });
  });

  it.each([
    ["an unknown store", []],
    ["a merged store without its target", [merged("a", "live")]],
    ["a chain of merged stores", [merged("a", "b"), merged("b", "live"), live]],
  ])("finds nothing for %s", async (_, stored) => {
    expect(await current("a", ...stored)).toEqual({ kind: "notFound" });
  });
});
