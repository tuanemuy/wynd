import { env } from "cloudflare:test";
import { createFakePlaceDirectory } from "@repo/core/application/__tests__/placeDirectory";
import type { LocationCandidate } from "@repo/core/domain/store/ports/placeDirectory";
import { describe, expect, it, vi } from "vitest";
import { locationStatements } from "../locationData";
import { createD1PlaceDirectory } from "../placeDirectory";
import { unwrap } from "./fixtures";
import { describePlaceDirectory } from "./placeDirectoryContract";

const logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
const directory = createD1PlaceDirectory(env.DB, logger);

const load = (lines: readonly string[]) =>
  env.DB.batch(
    locationStatements(["kind,label,reading,lat,lng", ...lines].join("\n")).map(
      (statement) => env.DB.prepare(statement),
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
        ({ kind, label, location }) =>
          `${kind},${label},,${location.lat},${location.lng}`,
      ),
    );
    return directory;
  },
  unreachable: () => failing("D1_ERROR: Network connection lost."),
  refusing: () => failing("D1 DB is overloaded. Too many requests queued."),
});

describePlaceDirectory("the fake", {
  holding: async (locations) => createFakePlaceDirectory(locations),
  unreachable: () => createFakePlaceDirectory("unavailable"),
  refusing: () => createFakePlaceDirectory("unavailable"),
});

describe("createD1PlaceDirectory", () => {
  const labels = async (query: string) =>
    unwrap(await directory.searchLocations(query, 10)).map(
      ({ label }) => label,
    );

  it("finds a location by its reading, in either kana", async () => {
    await load(["station,渋谷駅,しぶやえき,35.658,139.7016"]);
    expect(await labels("シブヤ")).toEqual(["渋谷駅"]);
    expect(await labels("ぶや")).toEqual(["渋谷駅"]);
  });

  it("puts equal ones first, then those that start with the query", async () => {
    await load([
      "area,新三条,しんさんじょう,35,135",
      "area,三条通,さんじょうどおり,35,135",
      "area,三条,さんじょう,35,135",
      "area,三条町,,35,135",
    ]);
    const ordered = ["三条", "三条通", "三条町", "新三条"];
    expect(await labels("三条")).toEqual(ordered);
    expect(await labels("さんじょう")).toEqual(["三条", "三条通", "新三条"]);
  });

  it("logs why it is unavailable", async () => {
    await failing("down").searchLocations("渋谷", 5);
    expect(logger.error).toHaveBeenLastCalledWith(expect.any(String), {
      cause: expect.objectContaining({ message: "down" }),
    });
  });

  it("replaces all locations with those of the data", async () => {
    await load(["area,谷中,やなか,35.72,139.76"]);
    await load(["area,根津,ねづ,35.72,139.76"]);
    expect(await labels("谷中")).toEqual([]);
    expect(await labels("根津")).toEqual(["根津"]);
  });

  it("takes data of any length", async () => {
    await load(Array.from({ length: 401 }, (_, i) => `area,町${i},,35,135`));
    const { results } = await env.DB.prepare("SELECT id FROM locations").all();
    expect(results).toHaveLength(401);
  });

  it("keeps a quote of a label", async () => {
    await load(["area,L'Avenue,,35,135"]);
    expect(await labels("l'a")).toEqual(["L'Avenue"]);
  });
});
