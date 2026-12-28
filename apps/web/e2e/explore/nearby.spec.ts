import { expect, type Page, test } from "@playwright/test";
import {
  CROWDED_TOWN,
  HEIGHT,
  layoutProblems,
  NOWHERE,
  SERVER_FUNCTIONS,
  standAt,
  TOWN,
  WIDTHS,
} from "../support/places";

const stores = (page: Page) =>
  page.getByRole("list", { name: "周辺のお店" }).getByRole("heading");

const TOWN_STORES = [
  "喫茶 水音",
  "紙と活字",
  "六角レコード",
  "立ち飲み たかせ",
  "鴨川のほとりで季節の野菜と発酵のごはんをゆっくり食べられる小さな食堂 みなも",
];

test("opening the app lists the listed stores around the location, nearest first", async ({
  page,
}) => {
  await standAt(page, TOWN);
  await page.goto("/");

  // Neither the closed store, the withdrawn one, the draft nor the merged one.
  await expect(stores(page)).toHaveText(TOWN_STORES);
  await expect(page.getByText("5件 · 中心から近い順")).toBeVisible();
  const first = page.getByRole("article").first();
  await expect(first).toContainText("カフェ・スイーツ");
  await expect(first).toContainText("280 m");
});

test("the view changes without a change of the range or another load", async ({
  page,
}) => {
  await standAt(page, TOWN);
  await page.goto("/");
  await expect(stores(page)).toHaveCount(5);
  const { searchParams } = new URL(page.url());
  const requests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/_serverFn/")) requests.push(request.url());
  });

  await page.getByRole("button", { name: "地図", exact: true }).click();
  await expect(page).toHaveURL(/view=map/);
  await expect(
    page.getByRole("list", { name: "地図のお店" }).getByRole("button"),
  ).toHaveCount(5);
  expect(new URL(page.url()).searchParams.get("range")).toBe(
    searchParams.get("range"),
  );

  await page.getByRole("button", { name: "一覧" }).click();
  await expect(stores(page)).toHaveCount(5);
  expect(requests).toEqual([]);
});

test("going back from a store keeps the range, the categories and the view, and loads again", async ({
  page,
}) => {
  await standAt(page, TOWN);
  await page.goto("/?view=map&categories=shopping,bar");
  await page.getByRole("button", { name: "立ち飲み たかせ" }).click();
  await expect(page.getByRole("article")).toContainText("お酒");
  await page.waitForLoadState("networkidle");
  const opened = page.url();
  expect(opened).toContain("range=");

  await page.getByRole("link", { name: "立ち飲み たかせ" }).click();
  await expect(page).toHaveURL("/stores/seed-takase");

  // The location must not be looked up again.
  await page.context().setGeolocation(NOWHERE);
  const reload = page.waitForRequest(SERVER_FUNCTIONS);
  await page.getByRole("button", { name: "戻る" }).click();
  await reload;
  await expect(page).toHaveURL(opened);
  await expect(
    page.getByRole("list", { name: "地図のお店" }).getByRole("button"),
  ).toHaveCount(3);
});

test("going back to the list returns to where it was scrolled", async ({
  page,
}) => {
  await standAt(page, CROWDED_TOWN);
  await page.goto("/");
  const store = page.getByRole("link", { name: "見本の店 40", exact: true });
  await store.scrollIntoViewIfNeeded();
  // The position is taken from the scroll event, which a click in the same
  // frame, faster than any person, would overtake.
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(resolve)),
  );
  await store.click();
  await expect(
    page.getByRole("heading", { level: 1, name: "見本の店 40" }),
  ).toBeVisible();
  await page.goBack();
  await expect(store).toBeInViewport();
});

test("without a location, the last range is shown", async ({ page }) => {
  await standAt(page, TOWN);
  await page.goto("/");
  await expect(stores(page)).toHaveCount(5);

  await page.context().clearPermissions();
  await page.goto("/");
  await expect(stores(page)).toHaveText(TOWN_STORES);
});

test("without a location and a last range, the location can be tried again", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Choose a location" }),
  ).toBeVisible();

  await standAt(page, TOWN);
  await page.getByRole("button", { name: "現在地を使う" }).click();
  await expect(stores(page)).toHaveCount(5);
});

test("a broken range in the URL is ignored", async ({ page }) => {
  await standAt(page, TOWN);
  await page.goto("/?range=1,2,3&categories=nothing&view=globe");
  await expect(stores(page)).toHaveCount(5);
});

test("a range without stores says so and leads to the map", async ({
  page,
}) => {
  await standAt(page, NOWHERE);
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "No places found" }),
  ).toBeVisible();
  await expect(page.getByText("0件 · 中心から近い順")).toBeVisible();
  await page.getByRole("button", { name: "地図に戻る" }).click();
  await expect(page).toHaveURL(/view=map/);
  await expect(
    page.getByRole("heading", { name: "No places found" }),
  ).toBeVisible();
});

test("more stores than can be shown are cut at 300, and it says so", async ({
  page,
}) => {
  await standAt(page, CROWDED_TOWN);
  await page.goto("/");
  await expect(page.getByText("Showing nearby places first")).toBeVisible();
  await expect(stores(page)).toHaveCount(300);
  await expect(stores(page).first()).toHaveText("見本の店 1");
  await expect(stores(page).last()).toHaveText("見本の店 300");
  await expect(page.getByText("300件")).toHaveCount(0);
});

test("the loading shows, and a failure keeps the range for another try", async ({
  page,
}) => {
  await standAt(page, TOWN);
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(SERVER_FUNCTIONS, async (route) => {
    await held;
    await route.abort();
  });
  await page.goto("/");
  await expect(page.getByText("読み込み中")).toBeAttached();
  release();

  const alert = page.getByRole("alert");
  await expect(alert).toContainText("Couldn’t load places");
  const opened = page.url();
  expect(opened).toContain("range=");

  await page.unroute(SERVER_FUNCTIONS);
  await page.getByRole("button", { name: "再読み込み" }).click();
  await expect(stores(page)).toHaveCount(5);
  expect(page.url()).toBe(opened);
});

test("going back to the stores without a connection fails with the range kept", async ({
  page,
}) => {
  await standAt(page, TOWN);
  // The nearby screen has not been shown in this document.
  await page.goto("/stores/seed-mizune");
  await page.getByRole("link", { name: "周辺へ" }).click();
  await expect(stores(page)).toHaveCount(5);
  await page.waitForLoadState("networkidle");
  const opened = page.url();
  await page.getByRole("link", { name: "紙と活字" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "紙と活字" }),
  ).toBeVisible();

  await page.context().setOffline(true);
  await page.getByRole("button", { name: "戻る" }).click();
  await expect(page.getByRole("alert")).toContainText("Couldn’t load places");
  await expect(page).toHaveURL(opened);
  await page.context().setOffline(false);
  await page.getByRole("button", { name: "再読み込み" }).click();
  await expect(stores(page)).toHaveCount(5);
});

for (const width of WIDTHS) {
  test(`the nearby screen fits a ${width}px wide screen`, async ({ page }) => {
    await page.setViewportSize({ width, height: HEIGHT });
    await standAt(page, TOWN);
    await page.goto("/");
    await expect(stores(page)).toHaveCount(5);
    expect(await layoutProblems(page)).toEqual([]);

    const last = page.getByRole("article").last();
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
    const [card, nav] = [
      await last.boundingBox(),
      await page
        .getByRole("navigation")
        .getByRole("link", { name: "周辺" })
        .boundingBox(),
    ];
    expect((card?.y ?? 0) + (card?.height ?? 0)).toBeLessThan(nav?.y ?? 0);

    await page.getByRole("button", { name: "地図", exact: true }).click();
    await page.getByRole("button", { name: "喫茶 水音" }).click();
    await expect(page.getByRole("article")).toBeInViewport({ ratio: 1 });
    expect(await layoutProblems(page)).toEqual([]);
  });
}
