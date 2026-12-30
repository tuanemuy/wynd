import type { OwnerActor } from "@repo/core/domain/shared/actor";
import type { GeoPoint } from "@repo/core/domain/shared/geo";
import type { StoreId } from "@repo/core/domain/shared/id";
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

export type InvalidUrl = Readonly<{ kind: "InvalidUrl" }>;

/** Of review sites and maps, whose pages are not the store's own. */
const UNACCEPTED_HOSTS = [
  "tabelog.com",
  "retty.me",
  "hotpepper.jp",
  "maps.google.com",
  "maps.app.goo.gl",
];
/** Not accepted below `/maps`. */
const MAP_HOSTS = ["google.com", "goo.gl"];

type SocialSite = Readonly<{
  kind: SocialLinkKind;
  /** The first is that of the normalized URL. */
  hosts: readonly [string, ...string[]];
  /** What comes before the handle in the path. */
  prefix: "/" | "/@";
  /** Paths that are pages of the service, not accounts. */
  reserved: readonly string[];
}>;

const SOCIAL_SITES: readonly SocialSite[] = [
  {
    kind: "instagram",
    hosts: ["instagram.com"],
    prefix: "/",
    reserved: ["p", "reel", "reels", "stories", "explore", "accounts", "tv"],
  },
  { kind: "tiktok", hosts: ["tiktok.com"], prefix: "/@", reserved: [] },
  {
    kind: "x",
    hosts: ["x.com", "twitter.com"],
    prefix: "/",
    reserved: ["home", "i", "intent", "share", "search"],
  },
  {
    kind: "facebook",
    hosts: ["facebook.com"],
    prefix: "/",
    reserved: ["profile.php", "share", "groups", "events"],
  },
  { kind: "youtube", hosts: ["youtube.com"], prefix: "/@", reserved: [] },
  {
    kind: "threads",
    hosts: ["threads.net", "threads.com"],
    prefix: "/@",
    reserved: [],
  },
];

const HANDLE = /^[a-z0-9._-]{1,50}$/;

/** Pages of one path, which a parameter of the query tells apart. */
const QUERY_PAGES: Readonly<Record<string, string>> = {
  "facebook.com/profile.php": "id",
  "youtube.com/watch": "v",
};

function readUrl(raw: string): URL | null {
  const text = raw.trim();
  // `URL` also takes "https:host" and drops line breaks.
  return /^https?:\/\/[^\s/]\S*$/i.test(text) && URL.canParse(text)
    ? new URL(text)
    : null;
}

const isAccepted = (host: string, path: string) =>
  !UNACCEPTED_HOSTS.some(
    (refused) => host === refused || host.endsWith(`.${refused}`),
  ) && !(MAP_HOSTS.includes(host) && path.startsWith("/maps"));

function socialLink(host: string, path: string): StoreLink | null {
  const site = SOCIAL_SITES.find(({ hosts }) => hosts.includes(host));
  if (!site || !path.startsWith(site.prefix)) return null;
  const { kind, hosts, prefix, reserved } = site;
  const [handle = ""] = path.slice(prefix.length).toLowerCase().split("/");
  if (!HANDLE.test(handle) || reserved.includes(handle)) return null;
  return {
    kind,
    url: `https://${hosts[0]}${prefix}${handle}`,
    handle,
    key: `${kind}:${handle}` as LinkKey,
  };
}

/** The part of the query to keep. `null` when it does not name the page. */
function pageQuery(site: string, query: URLSearchParams): string | null {
  const parameter = QUERY_PAGES[site.toLowerCase()];
  if (parameter === undefined) return "";
  const value = query.get(parameter) ?? "";
  return HANDLE.test(value.toLowerCase()) ? `?${parameter}=${value}` : null;
}

export const StoreLink = {
  parse: (raw: string): Result<StoreLink, InvalidUrl> => {
    const url = readUrl(raw);
    if (!url) return err({ kind: "InvalidUrl" });
    const host = url.hostname
      .replace(/\.$/, "")
      .replace(/^(?:(?:www|m)\.)+(?=[^.]+\.)/, "");
    if (!isAccepted(host, url.pathname)) return err({ kind: "InvalidUrl" });
    const path = url.pathname.replace(/\/+$/, "");
    const port = url.port && `:${url.port}`;
    const social = socialLink(host, url.pathname);
    if (social) return ok(social);
    const site = `${host}${port}${path}`;
    const query = pageQuery(site, url.searchParams);
    if (query === null) return err({ kind: "InvalidUrl" });
    return ok({
      kind: "website",
      // Some sites answer only with the "www.", so the URL keeps it.
      url: `${url.protocol}//${url.host}${path}${query}`,
      handle: null,
      key: `website:${site}${query}`.toLowerCase() as LinkKey,
    });
  },

  /** The link of the account that the owner signed in with. */
  forOwner: ({ identity: { provider }, handle }: OwnerActor): StoreLink => {
    const site = SOCIAL_SITES.find(({ kind }) => kind === provider);
    const link = site && socialLink(site.hosts[0], `${site.prefix}${handle}`);
    if (link?.handle !== handle)
      throw new Error(`Not a handle of ${provider}: ${handle}`);
    return link;
  },
};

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

/** Where a store comes from, which it gathers from every link and place. */
export type SourceFacts = Readonly<{
  links: readonly [StoreLink, ...StoreLink[]];
  placeRef: PlaceRef | null;
  profile: StoreProfile | null;
  favored: boolean;
}>;

/** What was found out about a store from its URL. */
export type IntakeFacts = SourceFacts &
  Readonly<{
    name: StoreName | null;
    place: Place | null;
    category: Category;
  }>;

/** What an admin and the owner may correct. */
export type StoreFacts = Readonly<{
  name: StoreName;
  place: Place;
  category: Category;
}>;

const startsWith = (bytes: Uint8Array, signature: string, offset = 0) =>
  [...signature].every(
    (character, i) => bytes[offset + i] === character.charCodeAt(0),
  );

export const IMAGE_MAX_BYTES = 10 * 2 ** 20;

/** The formats an image may have. */
export type ImageFormat = "image/jpeg" | "image/png" | "image/webp";

export const ImageFormat = {
  /** Goes by the content. `null` means that the format is not accepted. */
  detect: (bytes: Uint8Array): ImageFormat | null => {
    if (startsWith(bytes, "\xff\xd8\xff")) return "image/jpeg";
    if (startsWith(bytes, "\x89PNG\r\n\x1a\n")) return "image/png";
    if (startsWith(bytes, "RIFF") && startsWith(bytes, "WEBP", 8)) {
      return "image/webp";
    }
    return null;
  },
};

/** What the preview image of a store shows. */
export type PreviewContent = Readonly<{
  storeId: StoreId;
  /** Two contents have the same one exactly when they show the same. */
  revision: string;
  name: StoreName;
  category: Category;
  address: Address;
  location: GeoPoint;
  photoKey: ImageKey | null;
}>;
