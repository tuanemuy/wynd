-- Writes the blocks and lots of the addresses to `addresses.csv`, for
-- `scripts/dataSql.ts`. See docs/runtime_cloudflare.md.
COPY (
  WITH rows AS (
    SELECT
      address_levels[1]."value" AS prefecture,
      address_levels[2]."value" AS city,
      street,
      number,
      bbox.ymin AS lat,
      bbox.xmin AS lng
    FROM read_parquet(getvariable('source') || '/theme=addresses/type=address/*.parquet')
    WHERE is_inside(bbox) AND country = 'JP'
  )
  -- A lot in several parts is one row for each, of which any will do.
  SELECT prefecture || city || street || number AS address,
    round(arg_min(lat, (lat, lng)), 6) AS lat,
    round(arg_min(lng, (lat, lng)), 6) AS lng
  FROM rows
  WHERE regexp_full_match(prefecture, '.*[都道府県]')
    AND street <> ''
    AND NOT regexp_matches(street, '[\s,"]')
    AND regexp_full_match(number, '[0-9]+')
  GROUP BY address
  ORDER BY address
) TO 'addresses.csv' (FORMAT csv, HEADER, QUOTE '');
