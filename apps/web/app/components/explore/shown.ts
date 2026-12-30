import type { NearbyStores } from "./nearbySaves";
import type { Range } from "./range";

/** What the nearby screen is about to show or shows. */
export type Shown =
  | Readonly<{ kind: "finding" | "unavailable"; range: null }>
  | Readonly<{
      kind: "stores";
      range: Range;
      /** `null` when they did not load. */
      result: Promise<NearbyStores | null>;
      /** Names what `result` was asked for. */
      requestKey: string;
      onRetry: () => void;
    }>;
