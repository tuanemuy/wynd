-- Writes the municipalities, stations and towns to `locations.csv`, for
-- `scripts/dataSql.ts`. Among equal matches of a search the first line comes
-- first. See docs/runtime_cloudflare.md.
CREATE TABLE named AS
WITH divisions AS (
  SELECT
    'area' AS kind,
    CASE WHEN subtype = 'locality' AND class IS DISTINCT FROM 'hamlet' THEN 1 ELSE 3 END AS rank,
    names."primary" AS label,
    coalesce(names.common['ja-Hira'], '') AS reading,
    -- The municipality that a town is in.
    list_filter(hierarchies[1], lambda each: each.subtype = 'locality' AND each.name <> names."primary")[1].name AS city,
    coalesce(population, 0) AS weight,
    bbox.ymin AS lat,
    bbox.xmin AS lng
  FROM read_parquet(getvariable('source') || '/theme=divisions/type=division/*.parquet')
  WHERE is_inside(bbox) AND country = 'JP'
    AND subtype IN ('locality', 'macrohood', 'neighborhood', 'microhood')
    -- The town is enough to go to one of its blocks (丁目).
    AND NOT regexp_matches(names."primary", '丁目$')
),
-- The range holds parts of other countries, whose stations have no country.
japan AS (
  SELECT DISTINCT floor(lat * 5) AS y, floor(lng * 5) AS x FROM divisions
),
stations AS (
  SELECT
    'station' AS kind,
    2 AS rank,
    regexp_replace(names."primary", '駅$', '') || '駅' AS label,
    CASE WHEN names.common['ja-Hira'] IS NULL THEN ''
      ELSE regexp_replace(names.common['ja-Hira'], 'えき$', '') || 'えき' END AS reading,
    NULL AS city,
    0 AS weight,
    bbox.ymin AS lat,
    bbox.xmin AS lng
  FROM read_parquet(getvariable('source') || '/theme=base/type=infrastructure/*.parquet')
  WHERE is_inside(bbox) AND class IN ('railway_station', 'subway_station', 'railway_halt')
    AND (floor(bbox.ymin * 5), floor(bbox.xmin * 5)) IN (SELECT (y, x) FROM japan)
)
SELECT * FROM divisions UNION ALL SELECT * FROM stations;

COPY (
  -- The stations of several lines at one place are one, and so are a town and
  -- the part of it with the same name. A cell is about 1 km wide.
  WITH merged AS (
    SELECT kind, min(rank) AS rank, label, max(reading) AS reading, any_value(city) AS city,
      max(weight) AS weight, count(*) AS size, round(avg(lat), 5) AS lat, round(avg(lng), 5) AS lng
    FROM named
    WHERE regexp_matches(label, '[ぁ-んァ-ヶ一-龠]')
      AND NOT regexp_matches(label || reading, '[,"\s]')
    GROUP BY kind, label, coalesce(city, ''), round(lat, 2), round(lng, 2)
  )
  SELECT
    kind,
    -- Names that several towns have are told apart.
    label || CASE WHEN city IS NOT NULL AND count(*) OVER (PARTITION BY kind, label) > 1
      THEN '（' || city || '）' ELSE '' END AS label,
    reading,
    lat,
    lng
  FROM merged
  ORDER BY rank, weight DESC, size DESC, label, lat, lng
) TO 'locations.csv' (FORMAT csv, HEADER, QUOTE '');
