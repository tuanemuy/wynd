-- Writes the stores among the places to `places.jsonl`, for
-- `scripts/dataSql.ts`. See docs/runtime_cloudflare.md.
-- Municipalities in the forms that addresses have them, with and without their
-- district (郡) or ward (区), and the range that each covers.
CREATE TABLE cities AS
WITH official AS (
  SELECT address_levels[1]."value" AS prefecture, address_levels[2]."value" AS city,
    min(bbox.ymin) AS south, max(bbox.ymin) AS north, min(bbox.xmin) AS west, max(bbox.xmin) AS east
  FROM read_parquet(getvariable('source') || '/theme=addresses/type=address/*.parquet')
  WHERE is_inside(bbox) AND country = 'JP'
  GROUP BY ALL
),
named AS (
  SELECT DISTINCT * REPLACE (unnest([
    city,
    regexp_replace(city, '^.+?郡', ''),
    regexp_replace(city, '^(.+?市).+区$', '\1')
  ]) AS city)
  FROM official
  WHERE regexp_full_match(prefecture, '.*[都道府県]')
)
SELECT prefecture, city, min(south) - 0.01 AS south, max(north) + 0.01 AS north,
  min(west) - 0.01 AS west, max(east) + 0.01 AS east
FROM named
GROUP BY ALL;

CREATE TABLE stores AS
SELECT
  id,
  trim(regexp_replace(names."primary", '[\s\p{Z}\p{Cc}\x{FEFF}]+', ' ', 'g')) AS name,
  -- Without the postal code and with plain digits.
  regexp_replace(
    trim(regexp_replace(
      translate(addresses[1].freeform, '０１２３４５６７８９－−‐‑–', '0123456789-----'),
      '[\s\p{Z}\p{Cc}\x{FEFF}]+', ' ', 'g'
    )),
    '^(日本[、, ]*)?(〒? ?\d{3}-?\d{4} ?)?', ''
  ) AS street,
  trim(addresses[1].locality) AS locality,
  round(bbox.ymin, 6) AS lat,
  round(bbox.xmin, 6) AS lng,
  array_to_string(taxonomy.hierarchy, '/') AS type,
  list_distinct(coalesce(socials, []) || coalesce(websites, [])) AS links
FROM read_parquet(getvariable('source') || '/theme=places/type=place/*.parquet')
WHERE is_inside(bbox)
  AND addresses[1].country = 'JP'
  AND confidence >= 0.5
  AND operating_status IS DISTINCT FROM 'permanently_closed'
  AND taxonomy.hierarchy[1] IN (
    'food_and_drink', 'shopping', 'lifestyle_services', 'lodging', 'arts_and_entertainment'
  )
  -- Not what one follows a store of a town for.
  AND NOT list_has_any(taxonomy.hierarchy, [
    'convenience_store', 'pharmacy', 'vehicle_dealer', 'veterinary_care', 'lottery_vendor',
    'betting_center', 'casino', 'adult_entertainment_venue', 'sculpture_statue', 'street_art'
  ]);

COPY (
  WITH names AS (SELECT DISTINCT city FROM cities),
  located AS (
    SELECT stores.*,
      regexp_matches(street, '^(東京都|北海道|京都府|大阪府|.{2,3}県)') AS is_full,
      -- The municipality that the text starts with is surer than the field. It
      -- may be a ward without its city, of which several cities have one.
      coalesce(ward.city, village.city, ward_of_city.city, town.city) AS start,
      CASE WHEN ward.city IS NULL AND village.city IS NULL AND ward_of_city.city IS NOT NULL
        THEN regexp_extract(locality, '^.+?市') ELSE '' END AS city_of_ward
    FROM stores
    LEFT JOIN names AS ward ON ward.city = regexp_extract(street, '^[^\d]{1,6}?市[^\d]{1,4}?区')
    LEFT JOIN names AS village ON village.city = regexp_extract(street, '^[^\d]{1,4}?郡[^\d]{1,5}?[町村]')
    LEFT JOIN names AS ward_of_city ON regexp_matches(street, '^[^\d]{1,4}?区')
      AND ward_of_city.city = regexp_extract(locality, '^.+?市') || regexp_extract(street, '^[^\d]{1,4}?区')
    LEFT JOIN names AS town ON town.city = regexp_extract(street, '^[^\d]{1,6}?[市区町村]')
    -- A Japanese address, from the large to the small, down to a number.
    WHERE regexp_matches(street, '^[^\dA-Za-z]*[ぁ-んァ-ヶ一-龠][^\dA-Za-z]*\d')
  ),
  -- The point tells municipalities of one name apart. A place that is not in
  -- the one of its address has a wrong address or a wrong point.
  complete AS (
    SELECT located.*,
      CASE WHEN is_full THEN street
        ELSE prefecture || CASE WHEN start IS NULL THEN locality ELSE city_of_ward END || street
      END AS address
    FROM located
    LEFT JOIN cities ON cities.city = coalesce(start, locality)
      AND lat BETWEEN south AND north AND lng BETWEEN west AND east
    WHERE is_full OR prefecture IS NOT NULL
    QUALIFY row_number() OVER (PARTITION BY id ORDER BY prefecture) = 1
  )
  SELECT id, name, address, lat, lng, type, links
  FROM complete
  WHERE name <> '' AND length(name) <= 100 AND length(address) <= 200
  ORDER BY id
) TO 'places.jsonl' (FORMAT json);
