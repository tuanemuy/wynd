import type { FindStoresNearbyResult } from "@repo/core/application/store/findStoresNearby";
import type { Range } from "./range";

/** What the nearby screen is about to show or shows. */
export type Shown =
  | Readonly<{ kind: "finding" | "unavailable"; range: null }>
  | Readonly<{
      kind: "stores";
      range: Range;
      result: Promise<FindStoresNearbyResult>;
      /** Names what `result` was asked for. */
      requestKey: string;
    }>
  | Readonly<{ kind: "failed"; range: Range; onRetry: () => void }>;
