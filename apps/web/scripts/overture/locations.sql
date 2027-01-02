-- Writes the prefectures, municipalities, stations and towns to
-- `locations.csv`, for `scripts/dataSql.ts`. Needs the extension `spatial`. Among equal matches of a search
-- the first line comes first. See docs/runtime_cloudflare.md.

-- In meters.
CREATE MACRO distance(lat1, lng1, lat2, lng2) AS 2 * 6371008.8 * asin(sqrt(least(1,
  pow(sin(radians(lat1 - lat2) / 2), 2)
  + cos(radians(lat1)) * cos(radians(lat2)) * pow(sin(radians(lng1 - lng2) / 2), 2))));
-- About 10 km high, and 8 km or more wide.
CREATE MACRO cell(degrees) AS CAST(floor(degrees * 10) AS INTEGER);
-- 上川郡(十勝国) is one of several districts with the name.
CREATE MACRO plain(name) AS regexp_replace(name, '郡\(.*\)$', '郡');
-- The only municipality whose name comes without what it is.
CREATE MACRO locality(name) AS CASE name WHEN '箱根' THEN '箱根町' ELSE plain(name) END;
CREATE MACRO levels(hierarchy, wanted) AS
  list_transform(list_filter(hierarchy, lambda each: each.subtype = wanted), lambda each: locality(each.name));

-- The wards of the large cities. There are also 地区, which are none.
CREATE MACRO wards(hierarchy) AS
  list_filter(levels(hierarchy, 'macrohood'), lambda each: regexp_matches(each, '[^地]区$'));

CREATE TABLE divisions AS
WITH named AS (
  SELECT
    CASE
      WHEN subtype = 'region' THEN 'prefecture'
      WHEN subtype = 'locality' AND class IS DISTINCT FROM 'hamlet'
        AND regexp_matches(plain(names."primary"), '[市区町村郡]$') THEN 'municipality'
      WHEN subtype = 'macrohood' AND regexp_matches(names."primary", '[^地]区$') THEN 'ward'
      ELSE 'area'
    END AS kind,
    plain(names."primary") AS label,
    coalesce(names.common['ja-Hira'], '') AS reading,
    levels(hierarchies[1], 'region')[1] AS prefecture,
    list_filter(levels(hierarchies[1], 'locality'), lambda each: each <> plain(names."primary")) AS within,
    wards(hierarchies[1]) AS wards,
    coalesce(population, 0) AS population,
    bbox.ymin AS lat,
    bbox.xmin AS lng
  FROM (
    SELECT * REPLACE (CASE WHEN subtype = 'locality'
      THEN struct_update(names, "primary" := locality(names."primary")) ELSE names END AS names)
    FROM read_parquet(getvariable('source') || '/theme=divisions/type=division/*.parquet')
  )
  WHERE is_inside(bbox) AND country = 'JP'
    AND subtype IN ('region', 'locality', 'macrohood', 'neighborhood', 'microhood')
)
SELECT CASE kind WHEN 'ward' THEN 'municipality' ELSE kind END AS kind, label,
  CASE WHEN kind = 'prefecture' AND label LIKE '%都' THEN regexp_replace(reading, 'と$', '') || 'と'
    WHEN kind = 'municipality' AND label = '箱根町' THEN 'はこねまち' ELSE reading END AS reading,
  prefecture,
  -- Some have the district (郡) after the municipality, or in one.
  CASE WHEN label LIKE '%郡' AND kind = 'municipality' THEN '' ELSE coalesce(list_filter(within, lambda each: each LIKE '%郡')[1], '') END AS district,
  CASE WHEN kind IN ('area', 'ward') THEN coalesce(list_filter(within, lambda each: each NOT LIKE '%郡')[1], '') ELSE '' END AS municipality,
  CASE WHEN kind = 'area' THEN coalesce(wards[1], '') ELSE '' END AS ward,
  population, lat, lng
FROM named
-- 東京都 is there as a municipality as well.
WHERE NOT (kind = 'municipality' AND label = prefecture);

-- Of some municipalities the towns are only known to be in the district, and of
-- some the district is only known to the towns.
UPDATE divisions SET municipality = found.label FROM (
  SELECT town.prefecture, town.district, town.label AS town, town.lat, town.lng,
    arg_min(municipality.label, distance(town.lat, town.lng, municipality.lat, municipality.lng)) AS label
  FROM divisions AS town JOIN divisions AS municipality USING (prefecture)
  WHERE town.kind = 'area' AND town.municipality = '' AND town.district <> ''
    AND municipality.kind = 'municipality' AND regexp_matches(municipality.label, '[町村]$')
    AND municipality.district IN ('', town.district)
  GROUP BY ALL
) AS found
WHERE kind = 'area' AND municipality = '' AND divisions.prefecture = found.prefecture
  AND divisions.district = found.district AND divisions.label = found.town
  AND divisions.lat = found.lat AND divisions.lng = found.lng;
UPDATE divisions SET district = found.district FROM (
  SELECT prefecture, municipality, mode(district) AS district FROM divisions
  WHERE kind = 'area' AND district <> '' GROUP BY ALL
) AS found
WHERE kind <> 'prefecture' AND divisions.prefecture = found.prefecture
  AND CASE kind WHEN 'area' THEN divisions.municipality ELSE label END = found.municipality;
-- Some are there several times.
DELETE FROM divisions WHERE kind = 'municipality' AND rowid NOT IN (
  SELECT arg_max(rowid, (population, -rowid)) FROM divisions WHERE kind = 'municipality' GROUP BY prefecture, municipality, label
);

-- The borders tell the ward and the district of what comes without or with
-- another one.
CREATE TABLE borders AS
SELECT subtype, locality(names."primary") AS label, bbox, geometry
FROM read_parquet(getvariable('source') || '/theme=divisions/type=division_area/*.parquet')
WHERE country = 'JP' AND subtype IN ('locality', 'macrohood')
  AND bbox.xmax >= getvariable('west') AND bbox.xmin <= getvariable('east')
  AND bbox.ymax >= getvariable('south') AND bbox.ymin <= getvariable('north');

UPDATE divisions SET ward = borders.label FROM borders
WHERE kind = 'area' AND ward = '' AND municipality <> '' AND borders.subtype = 'macrohood'
  AND regexp_matches(borders.label, '[^地]区$')
  AND lng BETWEEN borders.bbox.xmin AND borders.bbox.xmax
  AND lat BETWEEN borders.bbox.ymin AND borders.bbox.ymax
  AND st_contains(borders.geometry, st_point(lng, lat));
UPDATE divisions SET district = found.label FROM (
  SELECT divisions.prefecture, divisions.label AS municipality, any_value(borders.label) AS label
  FROM divisions JOIN borders
    ON lng BETWEEN borders.bbox.xmin AND borders.bbox.xmax
    AND lat BETWEEN borders.bbox.ymin AND borders.bbox.ymax
    AND st_contains(borders.geometry, st_point(lng, lat))
  WHERE divisions.kind = 'municipality' AND regexp_matches(divisions.label, '[町村]$')
    AND borders.label LIKE '%郡'
  GROUP BY ALL
) AS found
WHERE kind <> 'prefecture' AND divisions.prefecture = found.prefecture
  AND CASE kind WHEN 'area' THEN divisions.municipality ELSE divisions.label END = found.municipality;

CREATE TABLE towns AS SELECT * FROM divisions WHERE kind = 'area';

-- People are where the towns are, so these tell where the middle of a
-- prefecture is, and how far it or a municipality reaches.
CREATE TABLE extents AS
WITH centers AS (
  SELECT 'prefecture' AS kind, prefecture, '' AS district, '' AS municipality, prefecture AS label,
    median(lat) AS lat, median(lng) AS lng
  FROM towns GROUP BY prefecture
  UNION ALL
  SELECT kind, prefecture, district, municipality, label, lat, lng FROM divisions WHERE kind = 'municipality'
)
SELECT centers.*,
  quantile_cont(distance(centers.lat, centers.lng, towns.lat, towns.lng), 0.8) AS radius
FROM centers JOIN towns ON towns.prefecture = centers.prefecture
  AND (centers.kind = 'prefecture'
    OR towns.municipality = centers.label
    OR (towns.municipality = centers.municipality AND towns.ward = centers.label)
    OR towns.district = centers.label)
GROUP BY ALL;

-- How the prefecture, the district and the municipality of a place are read, as
-- far as it is known.
CREATE TABLE read_parts AS
SELECT prefecture, label, regexp_replace(max(reading), '\s', '', 'g') AS reading FROM divisions
WHERE kind <> 'area' GROUP BY ALL;
CREATE MACRO reading_of(prefecture_of, part) AS coalesce(
  (SELECT reading FROM read_parts WHERE read_parts.prefecture = prefecture_of AND label = part), '');

CREATE TABLE areas AS
SELECT
  kind,
  label,
  reading,
  CASE kind WHEN 'prefecture' THEN '' ELSE concat_ws(' ', prefecture, nullif(district, ''), nullif(municipality, ''), nullif(ward, '')) END AS area,
  CASE kind WHEN 'prefecture' THEN '' ELSE concat_ws(' ', nullif(reading_of(prefecture, prefecture), ''),
    nullif(reading_of(prefecture, district), ''), nullif(reading_of(prefecture, municipality), ''),
    nullif(reading_of(prefecture, ward), '')) END AS area_reading,
  population AS weight,
  CASE kind WHEN 'prefecture' THEN extents.lat ELSE divisions.lat END AS lat,
  CASE kind WHEN 'prefecture' THEN extents.lng ELSE divisions.lng END AS lng,
  CASE kind WHEN 'prefecture' THEN radius
    WHEN 'municipality' THEN least(30000, greatest(1000, coalesce(radius, 1000)))
    ELSE 1000 END AS radius
FROM divisions LEFT JOIN extents USING (kind, prefecture, district, municipality, label);

CREATE TABLE stations AS
WITH named AS (
  SELECT
    regexp_replace(names."primary", '駅$', '') AS name,
    regexp_replace(coalesce(names.common['ja-Hira'], ''), 'えき$', '') AS reading,
    bbox.ymin AS lat,
    bbox.xmin AS lng
  FROM read_parquet(getvariable('source') || '/theme=base/type=infrastructure/*.parquet')
  WHERE is_inside(bbox) AND class IN ('railway_station', 'subway_station', 'railway_halt')
    AND names."primary" IS NOT NULL
), spots AS (SELECT DISTINCT lat, lng FROM named),
inside AS (
  SELECT lat, lng, list(label) AS municipalities
  FROM spots JOIN borders
    ON lng BETWEEN borders.bbox.xmin AND borders.bbox.xmax
    AND lat BETWEEN borders.bbox.ymin AND borders.bbox.ymax
    AND st_contains(borders.geometry, st_point(lng, lat))
  GROUP BY ALL
)
-- A station is where the nearest town of its municipality is. The range holds
-- parts of other countries, where no town is near.
SELECT named.*,
  arg_min({'label': regexp_replace(label, '[一二三四五六七八九十]+丁目$', ''), 'area': area, 'area_reading': area_reading},
    (NOT coalesce(list_has_all(municipalities, string_split(area, ' ')[2:]), false),
      distance(named.lat, named.lng, areas.lat, areas.lng))) AS town
FROM named LEFT JOIN inside USING (lat, lng) JOIN areas
  ON cell(areas.lat) BETWEEN cell(named.lat) - 1 AND cell(named.lat) + 1
  AND cell(areas.lng) BETWEEN cell(named.lng) - 1 AND cell(named.lng) + 1
WHERE areas.kind = 'area'
GROUP BY ALL;

-- Many stations come without a reading. One nearby has the same name as the
-- municipality, the town or another line's station that it is called after.
CREATE TABLE known AS
SELECT name, reading, lat, lng FROM stations WHERE reading <> ''
UNION ALL
SELECT label, reading, lat, lng FROM areas WHERE reading <> ''
UNION ALL
SELECT regexp_replace(label, '[市区町村]$', ''),
  regexp_replace(reading, '(し|く|まち|ちょう|むら|そん)$', ''), lat, lng
FROM areas WHERE kind = 'municipality' AND reading <> '';
UPDATE stations SET reading = found.reading FROM (
  SELECT stations.name, stations.lat, stations.lng,
    arg_min(known.reading, distance(stations.lat, stations.lng, known.lat, known.lng)) AS reading
  FROM stations JOIN known USING (name)
  WHERE stations.reading = ''
    AND distance(stations.lat, stations.lng, known.lat, known.lng) < 20000
  GROUP BY ALL
) AS found
WHERE stations.reading = '' AND stations.name = found.name
  AND stations.lat = found.lat AND stations.lng = found.lng;

CREATE TABLE named AS
SELECT row_number() OVER (ORDER BY lat, lng, reading DESC) AS id, * FROM (
  SELECT *, '' AS town FROM areas
  -- The town is enough to go to one of its blocks (丁目).
  WHERE NOT regexp_matches(label, '丁目$')
  UNION ALL
  SELECT 'station', name || '駅', CASE reading WHEN '' THEN '' ELSE reading || 'えき' END,
    town.area, town.area_reading, 0, lat, lng, 1000, town.label
  FROM stations
)
WHERE regexp_matches(label, '[ぁ-んァ-ヶ一-龠]')
  AND NOT regexp_matches(label || reading || town, '[,"\s]')
  AND NOT regexp_matches(area || area_reading, '[,"]');

COPY (
  -- The stations of several lines at one place are one, and so are a town and
  -- the part of it with the same name. What is on a border stays in each
  -- municipality, so that it is found by all of them.
  WITH placed AS (
    SELECT named.*, min(other.id) AS place
    FROM named JOIN named AS other USING (kind, label, area)
    WHERE distance(named.lat, named.lng, other.lat, other.lng) < 1500
    GROUP BY ALL
  ), merged AS (
    SELECT kind, label, max(reading) AS reading, area, any_value(area_reading) AS area_reading,
      min(town) AS town, max(weight) AS weight, count(*) AS size,
      avg(lat) AS lat, avg(lng) AS lng, max(radius) AS radius
    FROM placed
    GROUP BY kind, label, area, place
  )
  SELECT kind, label, reading,
    -- Two stations of one name in one municipality are told apart by the town.
    area || CASE WHEN kind = 'station' AND count(*) OVER (PARTITION BY kind, label, area) > 1
      THEN ' ' || town ELSE '' END AS area,
    area_reading,
    round(lat, 5) AS lat, round(lng, 5) AS lng, CAST(round(radius) AS INTEGER) AS radius
  FROM merged
  ORDER BY CASE kind WHEN 'prefecture' THEN 0 WHEN 'municipality' THEN 1 WHEN 'station' THEN 2 ELSE 3 END,
    weight DESC, size DESC, label, area, lat, lng
) TO 'locations.csv' (FORMAT csv, HEADER, QUOTE '');
