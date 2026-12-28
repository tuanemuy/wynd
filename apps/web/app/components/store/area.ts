const PREFECTURE = /^(?:東京都|北海道|(?:京都|大阪)府|.{2,3}県)/;

// Names that hold one of 市, 郡, 町 and 村 inside come before the general form.
const MUNICIPALITY = new RegExp(
  [
    "(?:四日市|廿日市|野々市|市川|市原|大和郡山|郡山|郡上|小郡|蒲郡|東村山|武蔵村山|村山|村上|田村|羽村|町田|大町|十日町)市",
    "余市郡.+?[町村]",
    "佐波郡玉村町",
    "[^市区郡]+郡.+?[町村]",
    "[^市区]+市(?:[^市区町村]{1,3}区)?",
    "[^市区町村]{1,3}区",
    ".+?[町村]",
  ].join("|"),
);

/**
 * The neighborhood in an address, for the short places where the whole address
 * does not fit: "京都市中京区木屋町通三条下る123" gives "木屋町通三条下る". It
 * is a guess from the text, and falls back to the whole address.
 */
export function areaOf(address: string): string {
  const local = address.replace(PREFECTURE, "");
  const rest = local.replace(new RegExp(`^(?:${MUNICIPALITY.source})`), "");
  return rest.split(/[\s\d０-９]/)[0] || address;
}
