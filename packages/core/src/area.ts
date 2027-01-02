/** What an address tells of where a store is, for the screens and the preview images. */

const POSTAL_CODE = /^〒?\s*\d{3}-?\d{4}\s*/;
/** For a regular expression. */
export const PREFECTURES =
  "北海道|(?:青森|岩手|宮城|秋田|山形|福島|茨城|栃木|群馬|埼玉|千葉|神奈川|新潟|富山|石川|福井|山梨|長野|岐阜|静岡|愛知|三重|滋賀|兵庫|奈良|和歌山|鳥取|島根|岡山|広島|山口|徳島|香川|愛媛|高知|福岡|佐賀|長崎|熊本|大分|宮崎|鹿児島|沖縄)県|東京都|京都府|大阪府";
const PREFECTURE = new RegExp(`^(?:${PREFECTURES})`);

/** Cities with wards. */
const DESIGNATED =
  "札幌|仙台|さいたま|千葉|横浜|川崎|相模原|新潟|静岡|浜松|名古屋|京都|大阪|堺|神戸|岡山|広島|北九州|福岡|熊本";

// Names that hold a 市, 区, 町, 村 or 郡 themselves come before the general
// forms. `area.test.ts` has all municipalities.
const CITY =
  "(?:四日市|廿日市|野々市|市川|市原|大和郡山|郡山|郡上|小郡|蒲郡|十日町|大町|町田|村上|村山|東村山|武蔵村山|田村|大村|羽村|(?!(?:余|高|上|下)市)[^市区町村郡]+)市";
const DISTRICT = "(?:高市|余市|(?:東|西|北)村山|田村|[^市区町村郡]+)郡";
const WARD = "(?:中村|[^市区町村]{1,4})区";
const TOWN =
  "(?:市川三郷町|市川町|余市町|上市町|下市町|玉村町|大町町|村田町|上郡町|[^町村]+[町村])";

const MUNICIPALITY = new RegExp(
  `^(?:${[
    `(?<city>(?:${DESIGNATED})市)(?<ward>${WARD})`,
    `(?<only>${CITY}|${WARD})`,
    `(?<district>${DISTRICT})?(?<town>${TOWN})`,
  ].join("|")})`,
);

/**
 * What the start of an address without its prefecture tells of the
 * municipality: ["京都市", "中京区"], ["高市郡", "明日香村"] or ["渋谷区"].
 */
export function municipalityParts(local: string): readonly string[] {
  const { city, ward, only, district, town } =
    MUNICIPALITY.exec(local)?.groups ?? {};
  return [city, ward, only, district, town].filter(
    (part) => part !== undefined,
  );
}

/** 八丈島八丈町 and 三宅島三宅村 have the island before the municipality. */
const AFTER_ISLAND = /(?<=^(?:八丈|三宅)島)/;
/** A postal code, for example, however it is written. */
const BEFORE_NAMES = /^(?:\P{L}|ー)*/u;

/**
 * What stands before the names, the prefecture, the municipality in its parts
 * and what is left of an address without spaces. The first two are empty where
 * it has none.
 */
export function addressParts(address: string): readonly string[] {
  const [start = ""] = BEFORE_NAMES.exec(address) ?? [];
  const local = address.slice(start.length);
  const [prefecture = ""] = PREFECTURE.exec(local) ?? [];
  const municipality = municipalityParts(
    local.slice(prefecture.length),
  ).flatMap((part) => part.split(AFTER_ISLAND));
  const parts = [start, prefecture, ...municipality];
  return [...parts, address.slice(parts.join("").length)];
}

const withoutPrefecture = (address: string) =>
  address.normalize("NFKC").replace(POSTAL_CODE, "").replace(PREFECTURE, "");

/** "京都市中京区", or `null` when the address does not show one. */
export function municipalityOf(address: string): string | null {
  return municipalityParts(withoutPrefecture(address)).join("") || null;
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
  const municipality = municipalityParts(local).join("");
  if (municipality === "") return null;
  const rest = local.slice(municipality.length);
  return rest.trim().split(/[\s\d]/)[0] || null;
}
