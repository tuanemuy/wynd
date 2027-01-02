import { env } from "cloudflare:test";
import type { D1PreparedStatement } from "@cloudflare/workers-types";
import {
  areaParts,
  createFakePlaceDirectory,
} from "@repo/core/application/__tests__/placeDirectory";
import { Circle, EARTH_RADIUS_METERS } from "@repo/core/domain/shared/geo";
import type { LocationCandidate } from "@repo/core/domain/store/ports/placeDirectory";
import { Address } from "@repo/core/domain/store/valueObject";
import { describe, expect, it, vi } from "vitest";
import { addressStatements } from "../addressData";
import { locationStatements } from "../locationData";
import { placeStatements } from "../placeData";
import { createD1PlaceDirectory } from "../placeDirectory";
import { point, unwrap } from "./fixtures";
import { describePlaceDirectory } from "./placeDirectoryContract";

const logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
const directory = createD1PlaceDirectory(env.DB, logger);

type PlaceData = Readonly<{
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  type: string | null;
  links: readonly string[];
}>;
const loadPlaces = (places: readonly PlaceData[]) =>
  env.DB.batch(
    Array.from(
      placeStatements(places.map((place) => JSON.stringify(place))),
      (statement) => env.DB.prepare(statement),
    ),
  );

const load = (lines: readonly string[]) =>
  env.DB.batch(
    Array.from(
      locationStatements([
        "kind,label,reading,area,area_reading,lat,lng,radius",
        ...lines,
      ]),
      (statement) => env.DB.prepare(statement),
    ),
  );

const loadAddresses = (lines: readonly string[]) =>
  env.DB.batch(
    Array.from(addressStatements(["address,lat,lng", ...lines]), (statement) =>
      env.DB.prepare(statement),
    ),
  );

const failing = (message: string) =>
  createD1PlaceDirectory(
    {
      prepare: () => {
        throw new Error(message);
      },
    } as unknown as typeof env.DB,
    logger,
  );

describePlaceDirectory("D1", {
  holding: async (locations: readonly LocationCandidate[]) => {
    await load(
      locations.map(
        ({ kind, label, area, location, radiusMeters }) =>
          `${kind},${label},,${areaParts(area).join(" ")},,${location.lat},${location.lng},${radiusMeters}`,
      ),
    );
    return directory;
  },
  holdingPlaces: async (places) => {
    await loadPlaces(
      places.map(({ placeRef, name, place, categoryHint, links }) => ({
        id: placeRef,
        name,
        address: place.address,
        lat: place.location.lat,
        lng: place.location.lng,
        type:
          { cafe: "cafe", shopping: "bookstore" }[categoryHint as string] ??
          "city_hall",
        links,
      })),
    );
    return directory;
  },
  holdingAddresses: async (addresses) => {
    await loadAddresses(
      Object.entries(addresses).map(
        ([address, { lat, lng }]) => `${address},${lat},${lng}`,
      ),
    );
    return directory;
  },
  unreachable: () => failing("D1_ERROR: Network connection lost."),
  refusing: () => failing("D1 DB is overloaded. Too many requests queued."),
  // Its tokens do not expire. One of another form is not taken.
  outdated: (token) => `v0:${token}`,
});

describePlaceDirectory("the fake", {
  holding: async (locations) => createFakePlaceDirectory(locations),
  holdingPlaces: async (places) => createFakePlaceDirectory([], places),
  holdingAddresses: async (addresses) =>
    createFakePlaceDirectory([], [], addresses),
  unreachable: () => createFakePlaceDirectory("unavailable"),
  refusing: () => createFakePlaceDirectory("unavailable"),
  outdated: (token) => `v0:${token}`,
});

describe("createD1PlaceDirectory", () => {
  const labels = async (query: string) =>
    unwrap(await directory.searchLocations(query, null, 10)).map(
      ({ label }) => label,
    );

  it("finds a location by its reading, in either kana", async () => {
    await load(["station,渋谷駅,しぶやえき,,,35.658,139.7016,1000"]);
    expect(await labels("シブヤ")).toEqual(["渋谷駅"]);
    expect(await labels("ぶや")).toEqual(["渋谷駅"]);
  });

  it("puts equal ones first, then those that start with the query", async () => {
    await load([
      "area,新三条,しんさんじょう,,,35,135,1000",
      "area,三条通,さんじょうどおり,,,35,135,1000",
      "area,三条,さんじょう,,,35,135,1000",
      "area,三条町,,,,35,135,1000",
    ]);
    const ordered = ["三条", "三条通", "三条町", "新三条"];
    expect(await labels("三条")).toEqual(ordered);
    expect(await labels("さんじょう")).toEqual(["三条", "三条通", "新三条"]);
  });

  it("finds a location by the reading of its name without the last part", async () => {
    await load([
      "municipality,高崎台市,たかさきだいし,,,36,139,1000",
      "station,高崎駅,たかさきえき,群馬県 高崎市,ぐんまけん たかさきし,36,139,1000",
      "municipality,高崎市,たかさきし,群馬県,ぐんまけん,36,139,8209",
    ]);
    expect(await labels("たかさき")).toEqual(["高崎市", "高崎駅", "高崎台市"]);
  });

  it.each([
    ["都", "と"],
    ["道", "どう"],
    ["府", "ふ"],
    ["県", "けん"],
    ["郡", "ぐん"],
    ["市", "し"],
    ["区", "く"],
    ["町", "まち"],
    ["町", "ちょう"],
    ["村", "むら"],
    ["村", "そん"],
    ["駅", "えき"],
  ])("takes a name without %s (%s) for the same", async (suffix, reading) => {
    await load([
      "municipality,川内市,かわうちし,,,36,139,1000",
      `station,川${suffix},かわ${reading},,,36,139,1000`,
    ]);
    const ordered = [`川${suffix}`, "川内市"];
    expect(await labels("川")).toEqual(ordered);
    expect(await labels("かわ")).toEqual(ordered);
  });

  it("takes an address from the start of each part on", async () => {
    await load(["area,本町,,福島県 郡山市,,36,139,1000"]);
    expect(await labels("福島県郡山市本町")).toEqual(["本町"]);
    expect(await labels("郡山本町")).toEqual(["本町"]);
    expect(await labels("山市本町")).toEqual([]);
    expect(await labels("福島県本町")).toEqual([]);
  });

  it("finds a location by the reading of what it is in", async () => {
    await load([
      "area,本町,,群馬県 高崎市,ぐんまけん たかさきし,36,139,1000",
      "area,本町,,東京都 中野区,とうきょうと なかのく,35,139,1000",
    ]);
    expect(await labels("タカサキ 本町")).toEqual(["本町"]);
    expect(await labels("ぐんまけん 本町")).toEqual(["本町"]);
    expect(await labels("きょうと 本町")).toEqual([]);
    expect(await labels("たかさき")).toEqual([]);
  });

  it("searches for a query of many parts", async () => {
    await load(["area,一二三四五 六,,,,35,135,1000"]);
    expect(await labels("一 二 三 四 五 六")).toEqual(["一二三四五 六"]);
    expect(await labels("一 二 三 四 五 七")).toEqual([]);
    expect(await labels(Array(50).fill("一").join(" "))).toEqual([]);
    const near = point(35, 135);
    const found = await directory.searchLocations(
      "一 二 三 四 五 六",
      near,
      10,
    );
    expect(unwrap(found)).toHaveLength(1);
  });

  it("finds by ヶ the rows from before the migration", async () => {
    await env.DB.batch([
      env.DB.prepare("DELETE FROM locations"),
      env.DB.prepare(
        "INSERT INTO locations (id, kind, label, search_label, search_reading, lat, lng) VALUES (1, 'station', '茅ヶ崎駅', '茅ゖ崎駅', 'ちがさきえき', 35.33, 139.41), (2, 'area', '関ヶ原', '関', '関ゖ原', 35.36, 136.47)",
      ),
      ...env.MIGRATIONS.flatMap(({ queries }) => queries)
        .filter((query) => query.includes("UPDATE `locations`"))
        .map((query) => env.DB.prepare(query)),
    ]);
    expect(await labels("茅ヶ崎")).toEqual(["茅ヶ崎駅"]);
    expect(await labels("茅ケ崎駅")).toEqual(["茅ヶ崎駅"]);
    expect(await labels("関ヶ原")).toEqual(["関ヶ原"]);
  });

  it("serves the rows from before they had an area", async () => {
    await env.DB.batch([
      env.DB.prepare("DELETE FROM locations"),
      env.DB.prepare(
        "INSERT INTO locations (id, kind, label, search_label, search_reading, lat, lng) VALUES (1, 'area', '渋谷区', '渋谷区', 'しぶやく', 35.664, 139.6982)",
      ),
    ]);
    const near = point(35.66, 139.7);
    expect(unwrap(await directory.searchLocations("渋谷", near, 10))).toEqual([
      {
        label: "渋谷区",
        kind: "area",
        area: "",
        location: point(35.664, 139.6982),
        radiusMeters: 1000,
      },
    ]);
  });

  it("logs why it is unavailable", async () => {
    await failing("down").searchLocations("渋谷", null, 5);
    expect(logger.error).toHaveBeenLastCalledWith(expect.any(String), {
      cause: expect.objectContaining({ message: "down" }),
    });
  });

  it("replaces all locations with those of the data", async () => {
    await load(["area,谷中,やなか,,,35.72,139.76,1000"]);
    await load(["area,根津,ねづ,,,35.72,139.76,1000"]);
    expect(await labels("谷中")).toEqual([]);
    expect(await labels("根津")).toEqual(["根津"]);
  });

  it("takes data of any length", async () => {
    await load(
      Array.from({ length: 401 }, (_, i) => `area,町${i},,,,35,135,1000`),
    );
    const { results } = await env.DB.prepare("SELECT id FROM locations").all();
    expect(results).toHaveLength(401);
  });

  it("keeps a quote of a label", async () => {
    await load(["area,L'Avenue,,,,35,135,1000"]);
    expect(await labels("l'a")).toEqual(["L'Avenue"]);
  });
});

describe("lookup of createD1PlaceDirectory", () => {
  const TOKYO = point(35.664, 139.699);
  const OSAKA = point(34.7024, 135.4959);
  const place = (
    id: string,
    overrides: Partial<PlaceData> = {},
  ): PlaceData => ({
    id,
    name: "カフェ ルナ",
    address: "東京都渋谷区神南1-1-1",
    ...TOKYO,
    type: null,
    links: [],
    ...overrides,
  });
  const branch = place("osaka", {
    address: "大阪府大阪市北区梅田3-1",
    ...OSAKA,
  });

  const found = async (values: object) => {
    const hint = { name: null, address: null, text: null, near: null };
    return unwrapOrNull(await directory.lookup({ ...hint, ...values }))
      ?.placeRef;
  };
  const unwrapOrNull = <T>(
    result: Readonly<{ ok: true; value: T } | { ok: false }>,
  ) => {
    if (!result.ok) throw new Error("The directory is unavailable");
    return result.value;
  };

  it("does not mind how the name and the address are written", async () => {
    await loadPlaces([place("a")]);
    expect(await found({ name: "ｶﾌｪルナ" })).toBe("a");
    expect(
      await found({
        address: "〒150-0041 渋谷区神南一丁目１番１号 ルナビル2F",
      }),
    ).toBe("a");
  });

  it("takes neither the name nor the address alone when both are given", async () => {
    await loadPlaces([place("a"), branch]);
    expect(
      await found({ name: "カフェルナ", address: "東京都渋谷区神南1-1-2" }),
    ).toBeUndefined();
    expect(
      await found({ name: "カフェルナ", address: "大阪市北区梅田3-1" }),
    ).toBe("osaka");
  });

  it.each([
    "東京都渋谷区",
    "渋谷区神南",
    "渋谷区神南１丁目",
    "神南1-1-1",
    "東京都 渋谷区 神南 一丁目１番地１",
  ])("takes the address %j for the one of the name", async (address) => {
    await loadPlaces([place("a"), branch]);
    expect(await found({ name: "カフェルナ", address })).toBe("a");
  });

  it("does not choose between two places of an incomplete address", async () => {
    await loadPlaces([
      place("a"),
      place("b", { address: "東京都渋谷区神南1-1-12" }),
    ]);
    const name = "カフェルナ";
    expect(await found({ name, address: "渋谷区神南1-1" })).toBeUndefined();
    expect(await found({ name, address: "渋谷区神南1-1-1" })).toBe("a");
  });

  it.each([
    ["東京都中央区", "福岡県福岡市中央区薬院1-1-1"],
    ["東京都北区", "大阪府大阪市北区梅田3-1"],
    ["東京都港区", "名古屋市港区1-1"],
    ["東京都", "大阪府大阪市北区梅田3-1"],
    ["東京都中央区1-1", "大阪府中央区1-1"],
    ["津市", "滋賀県大津市浜大津1-1-1"],
    ["東区", "東京都台東区谷中1-1"],
    ["大阪府東区", "大阪府大阪市城東区中央1-1"],
  ])("does not take the address %j for %j", async (typed, address) => {
    await loadPlaces([place("a", { address })]);
    const name = "カフェルナ";
    expect(await found({ name, address: typed })).toBeUndefined();
  });

  it("does not take a block of another prefecture without a name", async () => {
    await loadPlaces([place("a", { address: "大阪府中央区1-1" })]);
    expect(await found({ address: "東京都中央区1-1" })).toBeUndefined();
    expect(await found({ address: "大阪府中央区1-1" })).toBe("a");
  });

  it("takes an address whose prefecture is not known, from its start", async () => {
    await loadPlaces([place("a", { address: "渋谷区神南1-1-1" })]);
    const name = "カフェルナ";
    expect(await found({ name, address: "東京都渋谷区" })).toBe("a");
  });

  it("finds the whole address among more places of the name than it compares", async () => {
    await loadPlaces([
      { ...branch, id: "a" },
      ...Array.from({ length: 202 }, (_, index) =>
        place(`p${String(index).padStart(3, "0")}`, {
          address: `東京都渋谷区神南1-1-${index + 1}`,
        }),
      ),
    ]);
    const name = "カフェルナ";
    expect(await found({ name, address: "渋谷区神南1-1-202" })).toBe("p201");
    // There may be another one among those that are not read.
    expect(await found({ name, address: "大阪市北区" })).toBeUndefined();
  });

  it("tells branches apart by where the user looks", async () => {
    await loadPlaces([place("a"), branch]);
    expect(await found({ name: "カフェルナ", near: OSAKA })).toBe("osaka");
    expect(
      await found({ name: "カフェルナ", near: point(43, 141) }),
    ).toBeUndefined();
  });

  it("tells branches apart by the address of the text first", async () => {
    await loadPlaces([place("a"), branch]);
    const text = "渋谷区神南1丁目1-1で営業中";
    expect(await found({ name: "カフェルナ", text, near: OSAKA })).toBe("a");
  });

  it("does not take the text for a branch in a city whose name ends alike", async () => {
    await loadPlaces([
      place("tsu", { address: "三重県津市丸之内1-1" }),
      place("other", { address: "滋賀県草津市大路1-1", ...OSAKA }),
    ]);
    const text = "滋賀県大津市丸之内1-1";
    expect(await found({ name: "カフェルナ", text })).toBeUndefined();
  });

  it("finds a place wherever the user looks when its name is its own", async () => {
    await loadPlaces([place("a")]);
    expect(await found({ name: "カフェルナ", near: OSAKA })).toBe("a");
  });

  it("does not tell places at one block apart", async () => {
    await loadPlaces([place("a"), place("b", { name: "別の店" })]);
    expect(await found({ address: "渋谷区神南1-1-1" })).toBeUndefined();
  });

  it("logs why nothing could be looked up", async () => {
    await failing("down").lookup({
      name: "a",
      address: null,
      text: null,
      near: null,
    });
    expect(logger.error).toHaveBeenLastCalledWith(expect.any(String), {
      cause: expect.objectContaining({ message: "down" }),
    });
  });

  it("takes places of any number, with quotes in their names", async () => {
    await loadPlaces(
      Array.from({ length: 1500 }, (_, i) =>
        place(`p${i}`, { name: `L'Avenue ${i}` }),
      ),
    );
    expect(await found({ name: "l'avenue 1499" })).toBe("p1499");
  });
});

describe("geocode of createD1PlaceDirectory", () => {
  const locate = async (address: string) => {
    const result = await directory.geocode(unwrap(Address.parse(address)));
    if (!result.ok) throw new Error("The directory is unavailable");
    return result.value;
  };

  it.each([
    "台東区谷中1-2-3",
    "〒110-0001 東京都台東区谷中一丁目２番３号 谷中ビル2F",
    "東京都 台東区 谷中 1丁目2-3",
  ])("finds the address written as %j", async (address) => {
    await loadAddresses(["東京都台東区谷中1-2-3,35.72,139.766"]);
    expect(await locate(address)).toEqual(point(35.72, 139.766));
  });

  it("takes the block for an address in it that is not known", async () => {
    await loadAddresses([
      "東京都台東区谷中1-2,35.72,139.766",
      "東京都台東区谷中1-2-3,35.721,139.767",
    ]);
    expect(await locate("台東区谷中1-2-3-401")).toEqual(point(35.721, 139.767));
    expect(await locate("台東区谷中1-2-4")).toEqual(point(35.72, 139.766));
    expect(await locate("台東区谷中1-3-4")).toBeNull();
    expect(await locate("台東区谷中1")).toBeNull();
    expect(await locate("台東区谷中")).toBeNull();
  });

  it("does not choose between towns of the same name", async () => {
    await loadAddresses([
      "東京都府中市本町1-1,35.67,139.47",
      "広島県府中市本町1-1,34.57,133.23",
    ]);
    expect(await locate("府中市本町1-1")).toBeNull();
    expect(await locate("広島県府中市本町1-1")).toEqual(point(34.57, 133.23));
    expect(await locate("大阪府府中市本町1-1")).toBeNull();
  });

  it("takes the first of two rows of one block", async () => {
    await loadAddresses([
      "東京都台東区谷中1-2,35.72,139.766",
      "東京都台東区谷中1丁目2番,35.73,139.77",
    ]);
    expect(await locate("台東区谷中1-2")).toEqual(point(35.72, 139.766));
  });

  it("logs why an address could not be located", async () => {
    await failing("down").geocode(unwrap(Address.parse("a")));
    expect(logger.error).toHaveBeenLastCalledWith(expect.any(String), {
      cause: expect.objectContaining({ message: "down" }),
    });
  });
});

describe("searchArea of createD1PlaceDirectory", () => {
  const CENTER = point(35, 139);
  const RADIUS = 5000;
  const area = unwrap(Circle.create({ center: CENTER, radiusMeters: RADIUS }));
  const degreesOf = (meters: number) =>
    (meters / EARTH_RADIUS_METERS) * (180 / Math.PI);
  const at = (id: string, lat: number, lng: number): PlaceData => ({
    id,
    name: id,
    address: "a",
    lat,
    lng,
    type: null,
    links: [],
  });
  const search = async (token: string | null = null) => {
    const { places, nextPageToken } = unwrap(
      await directory.searchArea(area, token),
    );
    return { ids: places.map(({ placeRef }) => placeRef), nextPageToken };
  };

  it("takes the places up to the edge, and no corner of the square", async () => {
    const reach = degreesOf(RADIUS);
    await loadPlaces([
      at("north", 35 + reach - 1e-9, 139),
      at("tooFarNorth", 35 + reach + 1e-6, 139),
      at("south", 35 - reach + 1e-9, 139),
      at("tooFarSouth", 35 - reach - 1e-6, 139),
      at(
        "east",
        35,
        139 + degreesOf(RADIUS - 1) / Math.cos(Math.PI * (35 / 180)),
      ),
      at("corner", 35 + reach * 0.9, 139 + reach * 0.9),
    ]);
    expect((await search()).ids).toEqual(["south", "east", "north"]);
  });

  it("neither skips nor repeats a place while others come and go", async () => {
    const all = Array.from({ length: 45 }, (_, i) =>
      at(`p_${String(i).padStart(2, "0")}`, 35 + Math.floor(i / 7) / 999, 139),
    );
    await loadPlaces(all);
    const first = await search();
    // The token stands for a place, which may be gone by the next page.
    await loadPlaces([at("new", 34.99, 139), ...all.slice(20)]);
    const second = await search(first.nextPageToken);
    const third = await search(second.nextPageToken);
    expect([...first.ids, ...second.ids, ...third.ids]).toEqual(
      all.map(({ id }) => id),
    );
    expect(third.nextPageToken).toBeNull();
  });

  it("reads the places in the order of an index", async () => {
    const statements: string[] = [];
    const recording = {
      prepare: (sql: string) => {
        statements.push(sql);
        return env.DB.prepare(sql);
      },
    } as unknown as typeof env.DB;
    await createD1PlaceDirectory(recording, logger).searchArea(area, "35_a");
    const { results } = await env.DB.prepare(
      `EXPLAIN QUERY PLAN ${statements[0]}`,
    )
      .bind(
        ...Array.from(
          { length: statements[0]?.split("?").length ?? 1 },
          () => 0,
        ).slice(1),
      )
      .all();
    expect(
      (results as { detail: string }[]).map(({ detail }) => detail),
    ).toEqual([expect.stringContaining("places_lat (lat>? AND lat<?)")]);
  });

  it("logs why it is unavailable", async () => {
    await failing("down").searchArea(area, null);
    expect(logger.error).toHaveBeenLastCalledWith(expect.any(String), {
      cause: expect.objectContaining({ message: "down" }),
    });
  });
});

describe("addressNear of createD1PlaceDirectory", () => {
  /** Keeps what is asked of the database, and how often it is asked. */
  const recorded = () => {
    const statements: string[] = [];
    let batches = 0;
    const d1 = {
      prepare: (sql: string) => {
        statements.push(sql);
        return env.DB.prepare(sql);
      },
      batch: (all: D1PreparedStatement[]) => {
        batches += 1;
        return env.DB.batch(all);
      },
    } as unknown as typeof env.DB;
    return {
      near: createD1PlaceDirectory(d1, logger),
      statements,
      batches: () => batches,
    };
  };

  it("takes the first of two addresses at one point", async () => {
    await loadAddresses([
      "東京都台東区谷中1-2,35.72,139.766",
      "東京都台東区谷中1-3,35.72,139.766",
    ]);
    expect(await directory.addressNear(point(35.72, 139.766))).toEqual({
      ok: true,
      value: "東京都台東区谷中1-2",
    });
  });

  it("asks for all the points of one moment at once", async () => {
    await loadAddresses([
      "東京都台東区谷中1-2,35.72,139.766",
      "東京都渋谷区神南1-1,35.664,139.699",
    ]);
    const { near, batches } = recorded();
    const answers = await Promise.all(
      [
        point(35.72, 139.766),
        point(35.668, 139.699),
        point(30, 145),
        point(35.72, 139.766),
      ].map((each) => near.addressNear(each)),
    );
    expect(answers).toEqual(
      [
        "東京都台東区谷中1-2",
        "東京都渋谷区神南1-1",
        null,
        "東京都台東区谷中1-2",
      ].map((value) => ({ ok: true, value })),
    );
    expect(batches()).toBe(2);
  });

  it("reads only what is near, by an index", async () => {
    // A block every 11 m along the same parallel, and a crowd to the north.
    await loadAddresses(
      Array.from(
        { length: 4000 },
        (_, i) =>
          `東京都台東区谷中${i + 1},${i < 2000 ? 35.72 : 35.9},${139 + (i % 2000) / 8000}`,
      ),
    );
    const { near, statements } = recorded();
    expect(await near.addressNear(point(35.72, 139.1))).toEqual({
      ok: true,
      value: "東京都台東区谷中801",
    });
    expect(statements).toHaveLength(1);
    const { results } = await env.DB.prepare(
      `EXPLAIN QUERY PLAN ${statements[0]}`,
    )
      .bind(
        ...Array(statements[0]?.split("?").length ?? 1)
          .fill(0)
          .slice(1),
      )
      .all();
    expect(
      (results as { detail: string }[]).map(({ detail }) => detail),
    ).toContainEqual(
      expect.stringMatching(
        /addresses_near \(<expr>=\? AND lng>\? AND lng<\?\)/,
      ),
    );
  });

  it("logs why it is unavailable", async () => {
    await failing("down").addressNear(point(35, 139));
    expect(logger.error).toHaveBeenLastCalledWith(expect.any(String), {
      cause: expect.objectContaining({ message: "down" }),
    });
  });
});
