import type { Result } from "@repo/core/lib/result";
import type { StoreLink } from "../valueObject";

export type LinkProfile = Readonly<{
  displayName: string | null;
  bio: string | null;
  iconUrl: string | null;
  /** An account that the service knows as that of a business or a creator. */
  professional: boolean;
}>;

/** The service cannot be reached, or refuses because of a limit. */
export type SourceUnavailable = Readonly<{ kind: "SourceUnavailable" }>;

/** Reads the profile behind a link of a store. It only reads. */
export interface LinkProfileSource {
  /**
   * `null` for a link that no source exists for, which is every link but those
   * of Instagram. An account that is not professional and one that does not
   * exist look the same: nothing but `professional: false`.
   */
  fetch(
    link: StoreLink,
  ): Promise<Result<LinkProfile | null, SourceUnavailable>>;
}
