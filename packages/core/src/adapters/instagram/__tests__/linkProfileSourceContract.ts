import type { LinkProfileSource } from "@repo/core/domain/store/ports/linkProfileSource";
import { StoreLink } from "@repo/core/domain/store/valueObject";
import { describe, expect, it } from "vitest";

export type Account = Readonly<{
  name: string | null;
  bio: string | null;
  iconUrl: string | null;
  professional: boolean;
}>;

type Setup = Readonly<{
  /** A source with exactly these accounts of Instagram, by their handle. */
  holding(
    accounts: Readonly<Record<string, Account>>,
  ): Promise<LinkProfileSource>;
  unreachable(): Promise<LinkProfileSource>;
  /** Refuses because of a limit. */
  refusing(): Promise<LinkProfileSource>;
}>;

export const link = (url: string): StoreLink => {
  const parsed = StoreLink.parse(url);
  if (!parsed.ok) throw new Error(`Invalid: ${url}`);
  return parsed.value;
};
const CAFE_A = link("https://instagram.com/cafe_a");

const NOTHING = { displayName: null, bio: null, iconUrl: null };
const UNAVAILABLE = { ok: false, error: { kind: "SourceUnavailable" } };

/** Every adapter of `LinkProfileSource` keeps this, and so do its fakes. */
export function describeLinkProfileSource(name: string, setup: Setup): void {
  describe(`LinkProfileSource: ${name}`, () => {
    it("TC-ports-linkProfileSource-01 reads a professional account", async () => {
      const source = await setup.holding({
        cafe_a: {
          name: "Cafe A",
          bio: "渋谷のカフェ",
          iconUrl: "https://cdn.example/a.jpg",
          professional: true,
        },
      });
      expect(await source.fetch(CAFE_A)).toEqual({
        ok: true,
        value: {
          displayName: "Cafe A",
          bio: "渋谷のカフェ",
          iconUrl: "https://cdn.example/a.jpg",
          professional: true,
        },
      });
    });

    it("TC-ports-linkProfileSource-02 tells nothing of a personal account", async () => {
      const source = await setup.holding({
        person_a: {
          name: "Person A",
          bio: "日記",
          iconUrl: "https://cdn.example/p.jpg",
          professional: false,
        },
      });
      expect(
        await source.fetch(link("https://instagram.com/person_a")),
      ).toEqual({ ok: true, value: { ...NOTHING, professional: false } });
    });

    it("TC-ports-linkProfileSource-03 reads an account that set nothing", async () => {
      const source = await setup.holding({
        cafe_b: { name: null, bio: null, iconUrl: null, professional: true },
      });
      expect(await source.fetch(link("https://instagram.com/cafe_b"))).toEqual({
        ok: true,
        value: { ...NOTHING, professional: true },
      });
    });

    it("TC-ports-linkProfileSource-04 has no source for other links", async () => {
      const source = await setup.holding({
        shop_a: { name: "A", bio: "a", iconUrl: null, professional: true },
      });
      for (const url of [
        "https://www.tiktok.com/@shop_a",
        "https://x.com/shop_a",
        "https://facebook.com/shop_a",
        "https://youtube.com/@shop_a",
        "https://threads.net/@shop_a",
        "https://shop-a.example",
      ]) {
        expect(await source.fetch(link(url))).toEqual({
          ok: true,
          value: null,
        });
      }
    });

    it("TC-ports-linkProfileSource-05 needs no Instagram for other links", async () => {
      const source = await setup.unreachable();
      expect(
        await source.fetch(link("https://www.tiktok.com/@shop_a")),
      ).toEqual({ ok: true, value: null });
    });

    it("TC-ports-linkProfileSource-07 is unavailable when it cannot be reached", async () => {
      expect(await (await setup.unreachable()).fetch(CAFE_A)).toEqual(
        UNAVAILABLE,
      );
    });

    it("TC-ports-linkProfileSource-08 is unavailable when it refuses", async () => {
      expect(await (await setup.refusing()).fetch(CAFE_A)).toEqual(UNAVAILABLE);
    });

    it("TC-ports-linkProfileSource-09 answers alike for no account", async () => {
      const source = await setup.holding({});
      expect(
        await source.fetch(link("https://instagram.com/missing_b")),
      ).toEqual({ ok: true, value: { ...NOTHING, professional: false } });
    });
  });
}
