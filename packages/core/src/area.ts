/** What an address tells of where a store is, for the screens and the preview images. */

const POSTAL_CODE = /^〒?\s*\d{3}-?\d{4}\s*/;
const PREFECTURE = /^(?:東京都|北海道|(?:京都|大阪)府|.{2,3}県)/;

const MUNICIPALITY = new RegExp(
  `^(?:${[
    // Names that hold a 市 or a 郡 themselves come before the general forms.
    "(?:四日市|廿日市|野々市|市川|市原|大和郡山|郡山|郡上|小郡|蒲郡)市",
    "(?:高市|余市|[^市区郡]+)郡(?:玉村町|大町町|.+?[町村])",
    "[^市区]+市(?:[^市区町村]{1,4}区)?",
    "[^市区町村]{1,3}区",
    ".+?[町村]",
  ].join("|")})`,
);

const withoutPrefecture = (address: string) =>
  address.normalize("NFKC").replace(POSTAL_CODE, "").replace(PREFECTURE, "");

/** "京都市中京区", or `null` when the address does not show one. */
export function municipalityOf(address: string): string | null {
  return MUNICIPALITY.exec(withoutPrefecture(address))?.[0] ?? null;
}

/**
 * The municipality and the neighborhood of an address, as far as it shows them:
 * "京都市中京区 木屋町通三条下る".
 */
export function placeNameOf(address: string): string | null {
  return (
    [municipalityOf(address), areaOf(address)]
      .filter((part) => part !== null)
      .join(" ") || null
  );
}

/**
 * The neighborhood in an address, for the short places where the whole address
 * does not fit: "京都府京都市中京区木屋町通三条下る12" gives "木屋町通三条下る".
 * `null` when the address does not show one.
 */
export function areaOf(address: string): string | null {
  const local = withoutPrefecture(address);
  const rest = local.replace(MUNICIPALITY, "");
  if (rest === local) return null;
  return rest.trim().split(/[\s\d]/)[0] || null;
}
