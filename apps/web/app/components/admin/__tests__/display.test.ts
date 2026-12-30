import { describe, expect, it } from "vitest";
import {
  foundAs,
  nameOf,
  reportSummary,
  stateOf,
  summaryOfListing,
  waitingFor,
} from "../display";
import { validateListingSearch, validateListingsSearch } from "../search";
import { listing } from "./stores";

describe("a store in a list", () => {
  it("shows what it waits for, and where it is", () => {
    const at = { address: "京都府京都市中京区御幸町通三条上る" };
    expect(waitingFor(listing({ ...at, state: "awaitingConfirmation" }))).toBe(
      "確認待ち · 御幸町通三条上る",
    );
    expect(waitingFor(listing({ ...at, awaitingReview: true }))).toBe(
      "レビュー待ち · 御幸町通三条上る",
    );
  });

  it("shows its account while it has no address, once", () => {
    const waiting = { state: "awaitingAddress", address: null } as const;
    expect(waitingFor(listing(waiting))).toBe("住所待ち · @kissa.mizune");
    const nameless = listing({ ...waiting, name: null });
    expect(nameOf(nameless)).toBe("@kissa.mizune");
    expect(waitingFor(nameless)).toBe("住所待ち");
  });

  it("shows the state, the review and who verified it", () => {
    expect(stateOf(listing({ awaitingReview: true })).label).toBe(
      "掲載中 · レビュー待ち",
    );
    expect(stateOf(listing({ verified: true })).label).toBe(
      "掲載中 · 公式確認済み",
    );
    expect(summaryOfListing(listing({ address: null }))).toBe(
      "カフェ・スイーツ · 住所未設定",
    );
    expect(foundAs(listing({ state: "closed" }), null)).toBe("閉店");
  });
});

it("shows the time of a report as in Japan", () => {
  expect(reportSummary("closed", new Date("2026-12-11T15:05:00Z"))).toBe(
    "閉店している · 12月12日 00:05",
  );
});

it("drops what is not valid from the URL", () => {
  expect(validateListingsSearch({ q: 1, pages: "3" })).toEqual({
    q: "1",
    pages: 3,
  });
  expect(validateListingsSearch({ q: "  ", pages: 0 })).toEqual({});
  expect(validateListingsSearch({ q: {}, pages: 999 })).toEqual({ pages: 20 });
  expect(validateListingSearch({ task: "merge", q: "水音" })).toEqual({
    task: "merge",
    q: "水音",
  });
  expect(validateListingSearch({ task: "edit", q: "水音" })).toEqual({
    task: "edit",
  });
  expect(validateListingSearch({ task: "toString" })).toEqual({});
});
