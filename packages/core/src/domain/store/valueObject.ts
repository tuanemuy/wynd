import type { GeoPoint } from "@repo/core/domain/shared/geo";
import type { InvalidOneLineText } from "@repo/core/domain/shared/oneLineText";
import { OneLineText } from "@repo/core/domain/shared/oneLineText";
import { err, ok, type Result } from "@repo/core/lib/result";

declare const storeBrand: unique symbol;

type Branded<T, TName extends string> = T & { readonly [storeBrand]: TName };

export const STORE_NAME_MAX_LENGTH = 100;
export const ADDRESS_MAX_LENGTH = 200;

export type StoreName = Branded<
  OneLineText<typeof STORE_NAME_MAX_LENGTH>,
  "StoreName"
>;

export const StoreName = {
  parse: (raw: string) =>
    OneLineText.parse(raw, STORE_NAME_MAX_LENGTH) as Result<
      StoreName | null,
      InvalidOneLineText
    >,
};

export type Address = Branded<
  OneLineText<typeof ADDRESS_MAX_LENGTH>,
  "Address"
>;

export const Address = {
  parse: (raw: string) =>
    OneLineText.parse(raw, ADDRESS_MAX_LENGTH) as Result<
      Address | null,
      InvalidOneLineText
    >,
};

export type Place = Readonly<{ address: Address; location: GeoPoint }>;

/** The id of a place in the place directory. */
export type PlaceRef = Branded<string, "PlaceRef">;

/** Issued by `ImageStorage` only. */
export type ImageKey = Branded<string, "ImageKey">;

export const CATEGORIES = [
  "food",
  "cafe",
  "bar",
  "shopping",
  "beauty",
  "experience",
  "stay",
  "other",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const SOCIAL_LINK_KINDS = [
  "instagram",
  "tiktok",
  "x",
  "facebook",
  "youtube",
  "threads",
] as const;
export type SocialLinkKind = (typeof SOCIAL_LINK_KINDS)[number];

/** Two links with the same key point to the same account or site. */
export type LinkKey = Branded<string, "LinkKey">;

/** `url` is normalized and `handle` is lowercase. */
export type StoreLink = Readonly<{ url: string; key: LinkKey }> &
  (
    | Readonly<{ kind: SocialLinkKind; handle: string }>
    | Readonly<{ kind: "website"; handle: null }>
  );

export const BIO_MAX_LENGTH = 1000;

/** A profile with neither value does not exist: the store holds `null`. */
export type StoreProfile = Branded<
  Readonly<
    | { iconKey: ImageKey; bio: string | null }
    | { iconKey: ImageKey | null; bio: string }
  >,
  "StoreProfile"
>;

export type InvalidBio = Readonly<{ kind: "InvalidBio" }>;

export const StoreProfile = {
  /**
   * An empty `bio` means that there is none. `null` stands for no profile.
   * Characters are counted as code points.
   */
  create: ({
    iconKey,
    bio,
  }: {
    iconKey: ImageKey | null;
    bio: string | null;
  }): Result<StoreProfile | null, InvalidBio> => {
    if (bio !== null && [...bio].length > BIO_MAX_LENGTH) {
      return err({ kind: "InvalidBio" });
    }
    const text = bio === "" ? null : bio;
    return ok(
      iconKey === null && text === null
        ? null
        : ({ iconKey, bio: text } as StoreProfile),
    );
  },
};
