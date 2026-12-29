import { StoreLink } from "@repo/core/domain/store/valueObject";
import { expect, it } from "vitest";
import { NoLinkProfileSource } from "../linkProfileSource";

const fetch = (url: string) => {
  const link = StoreLink.parse(url);
  if (!link.ok) throw new Error(`Invalid: ${url}`);
  return NoLinkProfileSource.fetch(link.value);
};

it("answers as a source that can't be reached", async () => {
  expect(await fetch("https://instagram.com/cafe_a")).toEqual({
    ok: false,
    error: { kind: "SourceUnavailable" },
  });
  expect(await fetch("https://shop-a.example")).toEqual({
    ok: true,
    value: null,
  });
});
