-- Where the data comes from and how much of it is taken. Set `release`, and to
-- take a part of Japan `west`, `south`, `east` and `north`, before this file.
-- `source` can also be a copy of the release on this machine.
SET VARIABLE source = coalesce(
  getvariable('source'),
  's3://overturemaps-us-west-2/release/' || getvariable('release')
);
SET VARIABLE west = coalesce(getvariable('west'), 122.9);
SET VARIABLE south = coalesce(getvariable('south'), 24.0);
SET VARIABLE east = coalesce(getvariable('east'), 146.0);
SET VARIABLE north = coalesce(getvariable('north'), 45.6);

CREATE MACRO is_inside(bbox) AS
  bbox.xmin BETWEEN getvariable('west') AND getvariable('east')
  AND bbox.ymin BETWEEN getvariable('south') AND getvariable('north');
