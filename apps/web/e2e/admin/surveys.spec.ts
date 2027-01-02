import { type Browser, expect, type Page, test } from "@playwright/test";
import {
  HEIGHT,
  layoutProblems,
  SERVER_FUNCTIONS,
  standAt,
  WIDTHS,
} from "../support/places";
import { enterAs } from "../support/users";

// The job goes on with every survey that runs, also with that of another test.
test.describe.configure({ mode: "default" });

/** Where `seed/places.jsonl` has a place with links and one without. */
const PORT_TOWN = { latitude: 32.7448, longitude: 129.8735 };
const NOWHERE_NEAR = { latitude: 31.5, longitude: 131 };

const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name });
const start = (page: Page) => button(page, "この範囲で調査を始める");
const notice = (page: Page, text: string) =>
  page.getByRole("status").filter({ hasText: text });

async function openSurveys(browser: Browser, place = PORT_TOWN): Promise<Page> {
  const context = await browser.newContext({ serviceWorkers: "block" });
  await enterAs(context, "sample-admin");
  const page = await context.newPage();
  await standAt(page, place);
  await page.goto("/admin/surveys");
  await expect(start(page)).toBeEnabled();
  return page;
}

/** What Cloudflare does every minute. */
async function runJob(page: Page): Promise<void> {
  const cron = encodeURIComponent("* * * * *");
  const response = await page.request.get(
    `/cdn-cgi/local/scheduled?cron=${cron}`,
  );
  expect(response.ok(), await response.text()).toBe(true);
}

test("an admin has an area searched, and finds its stores", async ({
  browser,
}) => {
  const page = await openSurveys(browser);
  await page.goto("/admin");
  await page.getByRole("link", { name: "自動調査" }).click();
  await expect(page).toHaveURL("/admin/surveys");
  await expect(page.getByText("長崎市", { exact: true })).toBeVisible();
  await page.getByText("250 m", { exact: true }).click();
  await start(page).click();
  const newest = page.getByRole("listitem").first();
  await expect(newest).toContainText("出島町 · 250 m");
  await expect(newest).toContainText("調査中");
  await expect(
    newest.getByRole("button", { name: "停止", exact: false }),
  ).toBeVisible();

  await runJob(page);
  await page.reload();
  await expect(newest).toContainText("完了");

  await button(page, "戻る").click();
  await page
    .getByRole("textbox", { name: "店名・リンクで検索" })
    .fill("minatomachi.example");
  await expect(page.getByText("1件", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: /^港町珈琲 掲載中/ }).click();
  await expect(page.getByText("長崎市出島町1-1")).toBeVisible();
  await expect(page.getByText("掲載中 · レビュー待ち")).toBeVisible();

  await page.goto("/admin?q=リンクのない店");
  await expect(page.getByText("No matching places")).toBeVisible();
});

test("a survey is stopped once, and a stale screen says so", async ({
  browser,
}) => {
  const page = await openSurveys(browser, NOWHERE_NEAR);
  await start(page).click();
  const newest = page.getByRole("listitem").first();
  const stop = newest.getByRole("button", { name: /の調査を停止$/ });
  await expect(stop).toBeVisible();
  const other = await openSurveys(browser, NOWHERE_NEAR);

  await stop.focus();
  await page.keyboard.press("Enter");
  await expect(newest).toContainText("停止済み");
  await expect(
    notice(page, "31.500, 131.000の調査を停止しました"),
  ).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();

  const shown = other.getByRole("listitem").first();
  await shown.getByRole("button", { name: /の調査を停止$/ }).click();
  await expect(notice(other, "この調査はすでに終了しました")).toBeVisible();
  await expect(shown).toContainText("停止済み");
  await button(other, "再読み込み").click();
  await expect(notice(other, "この調査はすでに終了しました")).toHaveCount(0);
});

const surveyMap = (page: Page) =>
  page.getByRole("region", { name: "調査する範囲の地図" });

async function panMap(page: Page, by: number): Promise<void> {
  await expect(surveyMap(page).locator("canvas")).toBeVisible();
  const box = await surveyMap(page).boundingBox();
  if (!box) throw new Error("There is no map");
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - by, y, { steps: 6 });
  await page.mouse.up();
}

test("the area follows the map, and an earlier one is shown again", async ({
  browser,
}) => {
  const page = await openSurveys(browser);
  const center = page.getByText("長崎市", { exact: true });
  await expect(center).toBeVisible();
  await panMap(page, 80);
  // The point is shown until its name is known.
  await expect(center).toHaveCount(0);
  await expect(center).toBeVisible();

  // The seeded one, 1 km around another town.
  const earlier = button(page, "木屋町通三条下る · 1 kmを地図で見る").last();
  const itsCenter = page.getByText("京都市中京区", { exact: true });
  await earlier.click();
  await expect(itsCenter).toBeVisible();
  await expect(page.getByRole("radio", { name: "1 km" })).toBeChecked();

  await expectWholeCircle(page);
  await panMap(page, 120);
  await expect(itsCenter).toHaveCount(0);
  await earlier.click();
  await expect(itsCenter).toBeVisible();
});

/** The map is 200 high, and leaves 20 above and below the circle. */
const expectWholeCircle = (page: Page) =>
  expect(async () => {
    const box = await surveyMap(page)
      .locator('div[style^="width"].rounded-999')
      .boundingBox();
    expect(Math.abs((box?.width ?? 0) - 160)).toBeLessThanOrEqual(2);
    expect(box?.height).toBe(box?.width);
  }).toPass({ timeout: 5000 });

test("an area that is refused is chosen again", async ({ browser }) => {
  const page = await openSurveys(browser, NOWHERE_NEAR);
  await page.route(SERVER_FUNCTIONS, (route) =>
    route.continue({
      postData: (route.request().postData() ?? "").replace("500", "9000"),
    }),
  );
  await start(page).click();
  await expect(page.getByRole("alert")).toHaveText(
    "範囲外です。地図の中心と半径を選び直してください。",
  );
  await expect(start(page)).toBeDisabled();
  await expect(page.getByRole("radio", { name: "250 m" })).toBeFocused();
  await page.keyboard.press("Space");
  await expect(page.getByRole("radio", { name: "250 m" })).toBeChecked();
  await expect(start(page)).toBeEnabled();
});

test("only an admin sees the surveys", async ({ page }) => {
  for (const user of [null, "sample-regular"] as const) {
    if (user) await enterAs(page.context(), user);
    await page.goto("/admin/surveys");
    await expect(
      page.getByRole("heading", { name: "Admin access required" }),
    ).toBeVisible();
    expect(await page.content()).not.toContain("Scan history");
  }
});

for (const width of WIDTHS) {
  test(`the screen fits a width of ${width}`, async ({ browser }) => {
    const page = await openSurveys(browser);
    await page.setViewportSize({ width, height: HEIGHT });
    expect(await layoutProblems(page)).toEqual([]);
  });
}
