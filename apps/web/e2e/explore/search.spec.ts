import { expect, type Locator, type Page, test } from "@playwright/test";
import {
  HEIGHT,
  layoutProblems,
  mapOf,
  SERVER_FUNCTIONS,
  standAt,
  TOWN,
  WIDTHS,
} from "../support/places";

const pins = (page: Page) => mapOf(page).getByRole("button");
const cards = (page: Page) => page.getByRole("article");
const openSearch = (page: Page) =>
  page.getByRole("button", { name: /地名・駅名・店名で検索/ }).click();
const openFilter = (page: Page) =>
  page.getByRole("button", { name: /カテゴリーで絞り込む/ }).click();
const panel = (page: Page) => page.getByRole("dialog");

test("a station moves the range, from the map to the map", async ({ page }) => {
  await standAt(page, TOWN);
  await page.goto("/");
  await expect(pins(page)).toHaveCount(5);
  await openSearch(page);
  await page.getByRole("textbox").fill("うめだ");
  await panel(page)
    .getByRole("button", { name: /梅田駅/ })
    .click();

  await expect(panel(page)).toHaveCount(0);
  await expect(page.getByText("梅田駅")).toBeVisible();
  await expect(pins(page)).toHaveCount(3);

  // The name stays with the range, also after a reload.
  await page.reload();
  await expect(page.getByText("梅田駅")).toBeVisible();
  await expect(pins(page)).toHaveCount(3);

  // Clearing it takes the name away, and not the stores.
  const found = new URL(page.url()).searchParams.get("range");
  await expect(page.getByText("地名・駅名・店名で検索")).toHaveCount(0);
  await page.getByRole("button", { name: "検索をクリア" }).press("Enter");
  await expect(page.getByText("梅田駅")).toHaveCount(0);
  await expect(page.getByText("地名・駅名・店名で検索")).toBeVisible();
  await expect(
    page.getByRole("button", { name: /地名・駅名・店名で検索/ }),
  ).toBeFocused();
  expect(new URL(page.url()).searchParams.get("range")).toBe(found);
  await expect(pins(page)).toHaveCount(3);
});

test("a store moves the range to itself, from the list to the list", async ({
  page,
}) => {
  await standAt(page, TOWN);
  await page.goto("/?view=list");
  await expect(cards(page)).toHaveCount(5);
  await openSearch(page);
  await page.getByRole("textbox").fill("レコード");
  await panel(page)
    .getByRole("button", { name: /京都市中京区/ })
    .click();
  await expect(cards(page).first()).toContainText("六角レコード");
  await expect(cards(page).first()).toContainText(/[01] m/);
});

const chooseRecords = async (page: Page) => {
  await openSearch(page);
  await page.getByRole("textbox").fill("中京区 レコード");
  await panel(page)
    .getByRole("button", { name: /京都市中京区/ })
    .click();
};
const records = (page: Page) =>
  pins(page).and(page.getByRole("button", { name: "六角レコード" }));

/** The pin is between what covers the map, at the zoom of a 1 km range. */
const expectRecordsInView = async (page: Page) => {
  await expect(records(page)).toHaveAttribute("aria-pressed", "true");
  await expect(cards(page)).toContainText("六角レコード");
  await expect(page.getByText(/^縮尺 \d{3} m$/)).toBeVisible();
  const boxOf = async (locator: Locator) => {
    const box = await locator.boundingBox();
    if (!box) throw new Error("It is not on the screen");
    return box;
  };
  const bar = await boxOf(
    page.getByRole("button", { name: /カテゴリーで絞り込む/ }),
  );
  const buttons = await boxOf(
    page.getByRole("button", { name: "現在地に戻る" }),
  );
  await expect(async () => {
    const pin = await boxOf(records(page));
    expect(pin.y).toBeGreaterThan(bar.y + bar.height);
    expect(pin.y + pin.height).toBeLessThan(buttons.y);
  }).toPass();
};

for (const { width, height } of [
  { width: 390, height: HEIGHT },
  { width: 375, height: 560 },
]) {
  test(`a store is selected with its card on a ${height}px high map`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await standAt(page, TOWN);
    await page.goto("/?categories=bar");
    await expect(pins(page)).toHaveCount(1);
    await chooseRecords(page);
    await expectRecordsInView(page);
    await expect(page.getByRole("button", { name: "お酒を外す" })).toHaveCount(
      0,
    );

    // The same store again, from a map without a card.
    await page.mouse.click(15, 200);
    await expect(cards(page)).toHaveCount(0);
    await chooseRecords(page);
    await expectRecordsInView(page);

    await openSearch(page);
    await page.getByRole("textbox").fill("三条駅");
    await panel(page)
      .getByRole("button", { name: "三条駅 駅 · 京都府京都市東山区" })
      .click();
    await expect(panel(page)).toHaveCount(0);
    await expect(pins(page)).toHaveCount(5);
    await expect(cards(page)).toHaveCount(0);
  });
}

test("a store of the chosen categories keeps them, and stays selected on the map", async ({
  page,
}) => {
  await standAt(page, TOWN);
  await page.goto("/?view=list&categories=shopping");
  await chooseRecords(page);
  await expect(cards(page).first()).toContainText("六角レコード");
  await expect(
    page.getByRole("button", { name: "買い物を外す" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "地図", exact: true }).click();
  await expectRecordsInView(page);
  await expect(
    page.getByRole("button", { name: "買い物を外す" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "一覧", exact: true }).click();
  await page.getByRole("button", { name: "地図", exact: true }).click();
  await expect(pins(page).first()).toBeVisible();
  await expect(cards(page)).toHaveCount(0);
});

test("a municipality and a prefecture get a wider range than a station", async ({
  page,
}) => {
  await standAt(page, TOWN);
  await page.goto("/");
  const spanOf = async (query: string, name: string) => {
    await expect(pins(page).first()).toBeVisible();
    await openSearch(page);
    await page.getByRole("textbox").fill(query);
    await panel(page).getByRole("button", { name, exact: true }).click();
    await expect(page.getByText(query, { exact: true })).toBeVisible();
    const range = new URL(page.url()).searchParams.get("range") ?? "";
    const [, , south = 0, , north = 0] = range.split(",").map(Number);
    return Math.round((north - south) * 111.195 * 10) / 10;
  };
  expect(await spanOf("渋谷駅", "渋谷駅 駅 · 東京都渋谷区")).toBe(2);
  expect(await spanOf("渋谷区", "渋谷区 地名 · 東京都")).toBe(4.9);
  expect(await spanOf("京都府", "京都府 地名")).toBe(45.2);
});

test("leaving the search changes nothing", async ({ page }) => {
  await standAt(page, TOWN);
  await page.goto("/");
  await expect(pins(page)).toHaveCount(5);
  const opened = page.url();
  await openSearch(page);
  await page.getByRole("textbox").fill("六角");
  await expect(panel(page).getByText("六角通", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "キャンセル" }).click();
  await expect(panel(page)).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: /地名・駅名・店名で検索/ }),
  ).toBeFocused();
  expect(page.url()).toBe(opened);
});

test("the search says when nothing fits, and when it failed", async ({
  page,
}) => {
  await standAt(page, TOWN);
  await page.goto("/");
  await expect(pins(page)).toHaveCount(5);
  await openSearch(page);
  await page.getByRole("textbox").fill("六角坂");
  await expect(page.getByRole("heading", { name: "No results" })).toBeVisible();
  await expect(page.getByRole("textbox")).toHaveValue("六角坂");

  await page.route(SERVER_FUNCTIONS, (route) => route.abort());
  await page.getByRole("textbox").fill("六角");
  await expect(page.getByRole("alert")).toContainText("通信環境を確認");
  await page.unroute(SERVER_FUNCTIONS);
  await page.getByRole("button", { name: "再読み込み" }).click();
  await expect(panel(page).getByText("六角通", { exact: true })).toBeVisible();
});

test("the chosen categories hold in both views, and can be taken back", async ({
  page,
}) => {
  await standAt(page, TOWN);
  await page.goto("/?view=list");
  await expect(cards(page)).toHaveCount(5);
  await openFilter(page);
  await panel(page).getByLabel("お酒").check();
  await panel(page).getByLabel("買い物").check();
  await page.getByRole("button", { name: "3件を表示" }).click();
  await expect(page.getByText("3件 · 中心から近い順")).toBeVisible();
  await expect(cards(page)).toHaveCount(3);

  await page.getByRole("button", { name: "地図", exact: true }).click();
  await expect(pins(page)).toHaveCount(3);
  await page.getByRole("button", { name: "買い物を外す" }).click();
  await expect(pins(page)).toHaveCount(1);
  await page.getByRole("button", { name: "お酒を外す" }).click();
  await expect(pins(page)).toHaveCount(5);
});

for (const view of ["map", "list"]) {
  test(`the ${view} says that no store has the categories`, async ({
    page,
  }) => {
    await standAt(page, TOWN);
    await page.goto(`/?categories=stay&view=${view}`);
    await expect(
      page.getByRole("heading", { name: "No matching places" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "絞り込みを外す" }).click();
    await expect(view === "map" ? pins(page) : cards(page)).toHaveCount(5);
  });
}

for (const width of WIDTHS) {
  test(`the search and the categories fit a ${width}px wide screen`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: HEIGHT });
    await standAt(page, TOWN);
    await page.goto("/");
    await expect(pins(page)).toHaveCount(5);
    await openSearch(page);
    await page.getByRole("textbox").fill("六角");
    await expect(
      panel(page)
        .getByRole("button", { name: /六角レコード/ })
        .first(),
    ).toBeVisible();
    expect(await layoutProblems(page)).toEqual([]);
    await page.getByRole("button", { name: "キャンセル" }).click();

    await openFilter(page);
    await expect(page.getByRole("button", { name: /件を表示/ })).toBeInViewport(
      { ratio: 1 },
    );
    expect(await layoutProblems(page)).toEqual([]);
  });
}
