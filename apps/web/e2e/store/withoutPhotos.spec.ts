import { expect, type Locator, type Page, test } from "@playwright/test";
import {
  HEIGHT,
  layoutProblems,
  mapOf,
  standAt,
  TOWN_WITHOUT_PHOTOS,
  WIDTHS,
} from "../support/places";
import { enterAs } from "../support/users";

test.use({ viewport: { width: 390, height: HEIGHT } });

const heights = (rows: Locator) =>
  rows.evaluateAll((found) =>
    found.map((row) => Math.round(row.getBoundingClientRect().height)),
  );
const photos = (page: Page) => page.locator('main img[src^="/images/"]');

test("the nearby stores without photos have low cards with their category", async ({
  page,
}) => {
  await standAt(page, TOWN_WITHOUT_PHOTOS);
  await page.goto("/?view=list");
  const cards = page
    .getByRole("list", { name: "周辺のお店" })
    .getByRole("article");
  await expect(cards).toHaveCount(3);
  expect(await heights(cards)).toEqual([104, 104, 104]);
  await expect(photos(page)).toHaveCount(0);
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: HEIGHT });
    expect(await layoutProblems(page), `${width}`).toEqual([]);
  }

  await page.setViewportSize({ width: 390, height: HEIGHT });
  await page.getByRole("button", { name: "地図", exact: true }).click();
  await mapOf(page)
    .getByRole("button", { name: "喫茶 水音", exact: true })
    .click();
  const card = page.getByRole("article");
  await expect(card).toContainText("280 m");
  expect(await heights(card)).toEqual([104]);
});

test("the saves and the check-ins mix stores with and without photos", async ({
  page,
}) => {
  await enterAs(page.context(), "sample-mixed");
  await page.goto("/saves");
  const cards = page
    .getByRole("list", { name: "保存したお店" })
    .getByRole("article");
  await expect(cards).toHaveCount(3);
  expect(await heights(cards)).toEqual([248, 148, 120]);
  await expect(photos(page)).toHaveCount(1);

  await page.goto("/visits");
  await expect(page.getByRole("article")).toHaveCount(4);
  expect(await heights(page.getByRole("article"))).toEqual([84, 84, 84, 84]);
  await expect(photos(page)).toHaveCount(3);
});

test("the page of a store shows where it is when there is no photo", async ({
  page,
}) => {
  const strip = page
    .getByRole("list", { name: "リンク" })
    .locator("li")
    .filter({ hasText: "01喫茶 水音" });
  await page.goto("/stores/seed-plain-mizune");
  await expect(strip).toHaveCount(1);
  await expect(strip.locator("canvas")).toBeVisible();
  expect(await heights(strip)).toEqual([154]);
  await expect(photos(page)).toHaveCount(0);

  await page.getByRole("button", { name: "お店を共有" }).click();
  const preview = page
    .getByRole("dialog")
    .getByRole("region", { name: "共有プレビュー" });
  await expect(preview).toContainText("大阪市北区 木屋町三条");
  expect(await heights(preview)).toEqual([184]);

  await page.goto("/stores/seed-mizune");
  await expect(photos(page)).toHaveCount(1);
  await expect(strip).toHaveCount(0);
});
