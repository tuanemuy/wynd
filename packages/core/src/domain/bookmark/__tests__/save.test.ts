import { StoreId, UserId } from "@repo/core/domain/shared/id";
import { describe, expect, it } from "vitest";
import { Save, type Visit } from "../entity";
import { SaveConsolidation } from "../saveConsolidation";
import { Memo, VisitId } from "../valueObject";

const at = (hour: number) => new Date(Date.UTC(2026, 0, 1, hour));
const visit = (id: string, hour: number): Visit => ({
  id: VisitId.create(id),
  visitedAt: at(hour),
});
const memo = (raw: string) => {
  const parsed = Memo.parse(raw);
  if (!parsed.ok) throw new Error("Expected a memo");
  return parsed.value;
};
const save = (user: string, store: string, rest: Partial<Save> = {}): Save => ({
  userId: UserId.create(user),
  storeId: StoreId.create(store),
  savedAt: at(10),
  visits: [],
  memo: null,
  ...rest,
});

describe("Memo.parse", () => {
  it("takes up to 100 characters", () => {
    expect(Memo.parse("あ".repeat(100)).ok).toBe(true);
    expect(Memo.parse("あ".repeat(101)).ok).toBe(false);
  });
});

describe("Save", () => {
  it("starts without visits and memo", () => {
    const user = UserId.create("u1");
    expect(Save.create(user, StoreId.create("s1"), at(10))).toEqual(
      save("u1", "s1"),
    );
  });

  it("records a visit where its time belongs, and keeps the rest", () => {
    const before = save("u1", "s1", {
      visits: [visit("a", 11), visit("c", 13)],
      memo: memo("x"),
    });
    expect(Save.recordVisit(before, VisitId.create("b"), at(12))).toEqual({
      ...before,
      visits: [visit("a", 11), visit("b", 12), visit("c", 13)],
    });
    expect(before.visits).toHaveLength(2);
  });

  it("removes only the visit with the id", () => {
    const before = save("u1", "s1", {
      visits: [visit("a", 11), visit("b", 12)],
      memo: memo("x"),
    });
    expect(Save.removeVisit(before, VisitId.create("a"))).toEqual({
      ok: true,
      value: { ...before, visits: [visit("b", 12)] },
    });
    expect(Save.removeVisit(before, VisitId.create("c"))).toEqual({
      ok: false,
      error: { kind: "VisitNotFound" },
    });
  });

  it("replaces and removes the memo, and keeps the rest", () => {
    const before = save("u1", "s1", {
      visits: [visit("a", 11)],
      memo: memo("x"),
    });
    expect(Save.setMemo(before, memo("y"))).toEqual({
      ...before,
      memo: "y",
    });
    expect(Save.setMemo(before, null)).toEqual({ ...before, memo: null });
  });
});

describe("Save.combine", () => {
  it("keeps the identity of the primary save", () => {
    expect(Save.combine(save("u1", "s1"), save("u2", "s2"))).toEqual(
      save("u1", "s1"),
    );
  });

  it.each([
    [9, 10],
    [10, 9],
    [9, 9],
  ])("keeps the earlier of the times %d and %d", (primary, secondary) => {
    const combined = Save.combine(
      save("u1", "s1", { savedAt: at(primary) }),
      save("u2", "s1", { savedAt: at(secondary) }),
    );
    expect(combined.savedAt).toEqual(at(9));
  });

  it("orders the visits of both, and keeps the primary one of an id", () => {
    const combined = Save.combine(
      save("u1", "s1", { visits: [visit("a", 11), visit("b", 14)] }),
      save("u2", "s1", {
        visits: [visit("c", 10), visit("b", 12), visit("d", 13)],
      }),
    );
    expect(combined.visits).toEqual([
      visit("c", 10),
      visit("a", 11),
      visit("d", 13),
      visit("b", 14),
    ]);
  });

  it.each([
    ["P", "S", "P"],
    ["P", null, "P"],
    [null, "S", "S"],
    [null, null, null],
  ])("combines the memos %j and %j into %j", (primary, secondary, result) => {
    const combined = Save.combine(
      save("u1", "s1", { memo: primary === null ? null : memo(primary) }),
      save("u2", "s1", { memo: secondary === null ? null : memo(secondary) }),
    );
    expect(combined.memo).toBe(result);
  });
});

describe("SaveConsolidation.planUserMerge", () => {
  const [u1, u2] = ["u1", "u2"];

  it("inserts new saves, combines shared ones and deletes those of the guest", () => {
    const shared = save(u1, "s1", { memo: memo("account") });
    const guestShared = save(u2, "s1", { savedAt: at(9) });
    const guestOnly = save(u2, "s2", { visits: [visit("a", 11)] });
    expect(
      SaveConsolidation.planUserMerge(
        [shared, save(u1, "s3")],
        [guestShared, guestOnly],
        shared.userId,
      ),
    ).toEqual({
      insert: [{ ...guestOnly, userId: "u1" }],
      update: [{ ...shared, savedAt: at(9) }],
      delete: [
        { userId: "u2", storeId: "s1" },
        { userId: "u2", storeId: "s2" },
      ],
    });
  });

  it("plans nothing for a guest without saves", () => {
    const accountSave = save(u1, "s1");
    expect(
      SaveConsolidation.planUserMerge([accountSave], [], accountSave.userId),
    ).toEqual({ insert: [], update: [], delete: [] });
  });
});
