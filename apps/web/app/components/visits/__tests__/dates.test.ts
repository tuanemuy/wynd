import { expect, it } from "vitest";
import { displayDateTime, displayMonth } from "../dates";

const NOW = new Date("2026-12-29T00:00:00.000Z");

it("shows the time in Japan, whose day can be the next one", () => {
  expect(displayDateTime(new Date("2026-12-12T05:20:00.000Z"))).toBe(
    "12月12日（土） 14:20",
  );
  expect(displayDateTime(new Date("2026-12-31T15:05:00.000Z"))).toBe(
    "1月1日（金） 00:05",
  );
});

it("names the month, with the year when it is another one", () => {
  const month = (date: string) => displayMonth(new Date(date), NOW);
  expect(month("2026-11-30T14:59:59.999Z")).toBe("November");
  expect(month("2026-11-30T15:00:00.000Z")).toBe("December");
  expect(month("2025-12-31T14:59:59.999Z")).toBe("December 2025");
  expect(month("2025-12-31T15:00:00.000Z")).toBe("January");
});
