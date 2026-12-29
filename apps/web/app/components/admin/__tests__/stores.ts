import type { AdminStoreView } from "@repo/core/application/store/adminStoreView";
import type { StoreId } from "@repo/core/domain/shared/id";
import { StoreLink } from "@repo/core/domain/store/valueObject";

export const link = (url: string): StoreLink => {
  const parsed = StoreLink.parse(url);
  if (!parsed.ok) throw new Error(url);
  return parsed.value;
};

const links = [
  link("https://instagram.com/kissa.mizune"),
  link("https://mizune.example"),
];

/** A listed store that no one owns. */
export const listing = (
  overrides: Partial<AdminStoreView> = {},
): AdminStoreView => ({
  id: "s" as StoreId,
  version: 3,
  state: "listed",
  awaitingReview: false,
  verified: false,
  name: "喫茶 水音",
  category: "cafe",
  address: "京都府京都市中京区木屋町通三条下る12",
  iconUrl: null,
  photoUrl: null,
  handle: "kissa.mizune",
  url: "https://instagram.com/kissa.mizune",
  location: null,
  bio: null,
  links,
  removable: true,
  ...overrides,
});
