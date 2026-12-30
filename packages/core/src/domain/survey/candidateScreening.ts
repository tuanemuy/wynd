import type { PlaceMatch } from "@repo/core/domain/store/ports/placeDirectory";
import { StoreLink } from "@repo/core/domain/store/valueObject";

export type ScreenedCandidate =
  | Readonly<{ kind: "skip" }>
  | Readonly<{
      kind: "create";
      primary: StoreLink;
      extra: readonly StoreLink[];
    }>;

export const CandidateScreening = {
  /** A store needs a link. Instagram tells the most about one. */
  screen: ({ links }: Pick<PlaceMatch, "links">): ScreenedCandidate => {
    const readable = links.flatMap((url) => {
      const parsed = StoreLink.parse(url);
      return parsed.ok ? [parsed.value] : [];
    });
    const primary =
      readable.find(({ kind }) => kind === "instagram") ?? readable[0];
    return primary
      ? {
          kind: "create",
          primary,
          extra: readable.filter((link) => link !== primary),
        }
      : { kind: "skip" };
  },
};
