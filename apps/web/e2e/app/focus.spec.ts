import { expect, type Page, test } from "@playwright/test";
import { dragMap, SERVER_FUNCTIONS, standAt, TOWN } from "../support/places";
import { enterAs } from "../support/users";

// A button that takes itself away must not leave the focus at the start of the
// page: where it was is lost, and nothing is read out.

/** Presses the button with the keyboard, and waits until it is gone. */
async function pressAway(page: Page, name: string): Promise<void> {
  const button = page.getByRole("button", { name, exact: true });
  await button.press("Enter");
  await expect(button).toHaveCount(0);
}
const title = (page: Page) => page.locator("main h1");

async function failThenRetry(page: Page): Promise<void> {
  await expect(page.getByRole("alert")).toContainText("Couldn’t load");
  await page.unroute(SERVER_FUNCTIONS);
  await pressAway(page, "再読み込み");
}

type User = Parameters<typeof enterAs>[1];
const CASES: readonly (readonly [string, string, User | null, string])[] = [
  ["/?view=list&categories=stay", "絞り込みを外す", null, "喫茶 水音"],
  ["/?view=map&categories=stay", "絞り込みを外す", null, "現在地の周辺"],
  ["/?view=list&categories=cafe", "カフェ・スイーツを外す", null, "5件"],
  ["/saves?categories=stay", "絞り込みを外す", "sample-regular", "水音"],
  ["/saves?categories=cafe", "カフェ・スイーツを外す", "sample-regular", ""],
  ["/admin?q=zz", "検索を閉じる", "sample-admin", "Pending review"],
  ["/admin?q=水音", "検索を閉じる", "sample-admin", "Pending review"],
  [
    "/admin/stores/seed-mizune?task=merge&q=zz",
    "検索を閉じる",
    "sample-admin",
    "Source listing",
  ],
];
for (const [path, name, user, shown] of CASES) {
  test(`the title takes the focus of "${name}" on ${path}`, async ({
    page,
  }) => {
    if (user) await enterAs(page.context(), user);
    await standAt(page, TOWN);
    await page.goto(path);
    await pressAway(page, name);
    await expect(page.locator("main")).toContainText(shown);
    await expect(title(page)).toBeFocused();
  });
}

for (const [from, link] of [
  ["/stores/seed-mizune", "保存"],
  ["/saves", "チェックイン履歴"],
  ["/saves", "アカウント"],
  ["/?view=list", "喫茶 水音"],
] as const) {
  test(`the title takes the focus when "${link}" loads after a failure`, async ({
    page,
  }) => {
    await enterAs(page.context(), "sample-regular");
    await standAt(page, TOWN);
    await page.goto(from);
    const opening = page.getByRole("link", { name: link, exact: true });
    await expect(opening).toBeVisible();
    await page.waitForLoadState("networkidle");
    await page.route(SERVER_FUNCTIONS, (route) => route.abort());
    await opening.click();
    await failThenRetry(page);
    await expect(title(page)).toBeFocused();
  });
}

test("the title takes the focus of what is on the map", async ({ page }) => {
  await standAt(page, TOWN);
  await page.goto("/");
  const pins = page.getByRole("region", { name: "地図のお店" });
  await expect(pins.locator("canvas")).toBeVisible();
  await expect(page.getByRole("button", { name: /水音/ })).toBeVisible();
  await dragMap(page);
  await pressAway(page, "ここを中心に");
  await expect(title(page)).toBeFocused();
});

test("the title takes the focus of a notice that is closed", async ({
  page,
}) => {
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/stores/seed-mizune", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "お店を共有" }).click();
  await page.getByRole("button", { name: "リンクをコピー" }).click();
  await expect(page.getByText("リンクをコピーしました")).toBeVisible();
  await pressAway(page, "閉じる");
  await expect(title(page)).toBeFocused();
});

test("the field takes the focus of what is in the search", async ({ page }) => {
  await standAt(page, TOWN);
  await page.goto("/");
  await page
    .getByRole("button", { name: /地名・駅名・店名で検索/ })
    .press("Enter");
  const field = page.getByRole("textbox", { name: "地名・駅名・店名" });
  const clear = page.getByRole("button", { name: "入力を消す" });
  await field.fill("六角坂");
  await expect(page.getByRole("heading", { name: "No results" })).toBeVisible();
  for (const button of [clear.first(), clear.last()]) {
    await field.fill("六角坂");
    await expect(clear).toHaveCount(2);
    await button.press("Enter");
    await expect(clear).toHaveCount(0);
    await expect(field).toBeFocused();
  }
  await page.route(SERVER_FUNCTIONS, (route) => route.abort());
  await field.fill("六角");
  await failThenRetry(page);
  await expect(field).toBeFocused();
});
