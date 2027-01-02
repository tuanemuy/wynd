-- Writes the prefectures, municipalities, stations and towns to
-- `locations.csv`, for `scripts/dataSql.ts`. Among equal matches of a search
-- the first line comes first. See docs/runtime_cloudflare.md.

-- In meters.
CREATE MACRO distance(lat1, lng1, lat2, lng2) AS 2 * 6371008.8 * asin(sqrt(least(1,
  pow(sin(radians(lat1 - lat2) / 2), 2)
  + cos(radians(lat1)) * cos(radians(lat2)) * pow(sin(radians(lng1 - lng2) / 2), 2))));
-- About 10 km high, and 8 km or more wide.
CREATE MACRO cell(degrees) AS CAST(floor(degrees * 10) AS INTEGER);
CREATE MACRO levels(hierarchy, wanted) AS
  list_transform(list_filter(hierarchy, lambda each: each.subtype = wanted), lambda each: each.name);

CREATE TABLE divisions AS
SELECT
  CASE
    WHEN subtype = 'region' THEN 'prefecture'
    WHEN subtype = 'locality' AND class IS DISTINCT FROM 'hamlet' THEN 'municipality'
    ELSE 'town'
  END AS level,
  names."primary" AS label,
  coalesce(names.common['ja-Hira'], '') AS reading,
  levels(hierarchies[1], 'region')[1] AS prefecture,
  -- What a municipality or a town is in below the prefecture: "高崎市" or
  -- "加茂郡八百津町".
  array_to_string(
    list_filter(levels(hierarchies[1], 'locality'), lambda each: each <> names."primary"), ''
  ) AS city,
  coalesce(population, 0) AS population,
  bbox.ymin AS lat,
  bbox.xmin AS lng
FROM read_parquet(getvariable('source') || '/theme=divisions/type=division/*.parquet')
WHERE is_inside(bbox) AND country = 'JP'
  AND subtype IN ('region', 'locality', 'macrohood', 'neighborhood', 'microhood');
-- The data has 東京都 as a municipality as well.
DELETE FROM divisions WHERE level = 'municipality' AND label = prefecture;
CREATE TABLE towns AS SELECT * FROM divisions WHERE level = 'town';

-- People are where the towns are, so these tell where the middle of a
-- prefecture is, and how far it or a municipality reaches.
CREATE TABLE extents AS
WITH centers AS (
  SELECT 'prefecture' AS level, prefecture, '' AS city, prefecture AS label,
    median(lat) AS lat, median(lng) AS lng
  FROM towns GROUP BY prefecture
  UNION ALL
  SELECT level, prefecture, city, label, lat, lng FROM divisions WHERE level = 'municipality'
)
SELECT centers.*,
  quantile_cont(distance(centers.lat, centers.lng, towns.lat, towns.lng), 0.8) AS radius
FROM centers JOIN towns ON towns.prefecture = centers.prefecture
  AND (centers.level = 'prefecture' OR towns.city = centers.city || centers.label)
GROUP BY ALL;

CREATE TABLE areas AS
SELECT
  CASE level WHEN 'prefecture' THEN 0 WHEN 'municipality' THEN 1 ELSE 3 END AS rank,
  label,
  reading,
  CASE level WHEN 'prefecture' THEN '' ELSE prefecture || city END AS area,
  population AS weight,
  CASE level WHEN 'prefecture' THEN extents.lat ELSE divisions.lat END AS lat,
  CASE level WHEN 'prefecture' THEN extents.lng ELSE divisions.lng END AS lng,
  CASE level WHEN 'prefecture' THEN radius
    WHEN 'municipality' THEN least(30000, greatest(1000, coalesce(radius, 1000)))
    ELSE 1000 END AS radius
FROM divisions LEFT JOIN extents USING (level, prefecture, city, label);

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
)
-- A station is in the municipality of the nearest town. The range holds parts
-- of other countries, where no town is near.
SELECT named.*,
  arg_min(prefecture || city, distance(named.lat, named.lng, towns.lat, towns.lng)) AS area
FROM named JOIN towns
  ON cell(towns.lat) BETWEEN cell(named.lat) - 1 AND cell(named.lat) + 1
  AND cell(towns.lng) BETWEEN cell(named.lng) - 1 AND cell(named.lng) + 1
GROUP BY ALL;

-- Most stations come without a reading. One nearby has the same name as the
-- municipality, the town or another line's station that it is called after.
CREATE TABLE readings AS
SELECT name, reading, lat, lng FROM stations WHERE reading <> ''
UNION ALL
SELECT label, reading, lat, lng FROM areas WHERE reading <> ''
UNION ALL
SELECT regexp_replace(label, '[市区町村]$', ''),
  regexp_replace(reading, '(し|く|まち|ちょう|むら|そん)$', ''), lat, lng
FROM areas WHERE rank = 1 AND reading <> '';
UPDATE stations SET reading = found.reading FROM (
  SELECT stations.name, stations.lat, stations.lng,
    arg_min(readings.reading, distance(stations.lat, stations.lng, readings.lat, readings.lng)) AS reading
  FROM stations JOIN readings USING (name)
  WHERE stations.reading = ''
    AND distance(stations.lat, stations.lng, readings.lat, readings.lng) < 20000
  GROUP BY ALL
) AS found
WHERE stations.reading = '' AND stations.name = found.name
  AND stations.lat = found.lat AND stations.lng = found.lng;

CREATE TABLE named AS
SELECT row_number() OVER (ORDER BY lat, lng, reading DESC) AS id, * FROM (
  SELECT 'area' AS kind, * FROM areas
  -- The town is enough to go to one of its blocks (丁目).
  WHERE NOT regexp_matches(label, '丁目$')
  UNION ALL
  SELECT 'station', 2, name || '駅', CASE reading WHEN '' THEN '' ELSE reading || 'えき' END,
    area, 0, lat, lng, 1000
  FROM stations
)
WHERE regexp_matches(label, '[ぁ-んァ-ヶ一-龠]')
  AND NOT regexp_matches(label || reading || area, '[,"\s]');

COPY (
  -- The stations of several lines at one place are one, and so are a town and
  -- the part of it with the same name.
  WITH placed AS (
    SELECT named.*, min(other.id) AS place
    FROM named JOIN named AS other USING (kind, label, area)
    WHERE distance(named.lat, named.lng, other.lat, other.lng) < 1500
    GROUP BY ALL
  )
  SELECT kind, label, max(reading) AS reading, area,
    round(avg(lat), 5) AS lat, round(avg(lng), 5) AS lng, CAST(round(max(radius)) AS INTEGER) AS radius
  FROM placed
  GROUP BY kind, label, area, place
  ORDER BY min(rank), max(weight) DESC, count(*) DESC, label, area, lat, lng
) TO 'locations.csv' (FORMAT csv, HEADER, QUOTE '');
