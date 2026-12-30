import { type Id, idFactory } from "@repo/core/domain/shared/id";
import type { InvalidOneLineText } from "@repo/core/domain/shared/oneLineText";
import { OneLineText } from "@repo/core/domain/shared/oneLineText";
import type { Result } from "@repo/core/lib/result";

declare const memoBrand: unique symbol;

export type VisitId = Id<"VisitId">;
export const VisitId = idFactory<VisitId>("VisitId");

export const MEMO_MAX_LENGTH = 100;

export type Memo = OneLineText<typeof MEMO_MAX_LENGTH> & {
  readonly [memoBrand]: true;
};

export const Memo = {
  parse: (raw: string) =>
    OneLineText.parse(raw, MEMO_MAX_LENGTH) as Result<
      Memo | null,
      InvalidOneLineText
    >,
};

/** `visited` counts the savers with at least one visit. */
export type SaveCounts = Readonly<{ saved: number; visited: number }>;
