import { expect, type Page, test } from "@playwright/test";
import {
  HEIGHT,
  layoutProblems,
  SERVER_FUNCTIONS,
  WIDTHS,
} from "../support/places";
import { enterAs, tokenOf } from "../support/users";

// Every URL is of one test only, and each run of a test makes up another.
const newUrl = (name: string) =>
  `https://www.instagram.com/${name}.${Date.now().toString(36)}`;

const sheet = (page: Page) => page.locator("dialog[open]");
const fill = (page: Page, url: string) =>
  page.getByRole("textbox", { name: "お店のSNS・サイトのURL" }).fill(url);
const press = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true }).click();

async function saveByUrl(page: Page, url: string): Promise<void> {
  await press(page, "URLで保存");
  await fill(page, url);
  await press(page, "保存する");
}

test("a visitor saves a store that is not on the map, and a second person lists it", async ({
  page,
  browser,
}) => {
  const url = newUrl("e2e");
  await page.goto("/saves");
  await saveByUrl(page, "喫茶ひなた");
  await expect(page.getByRole("alert")).toContainText("お店の公式SNSか");
  expect(await tokenOf(page.context())).toBeNull();

  // The places of the seed know this name, and with it the address. It is far
  // from the towns of the other tests, whose lists it would join.
  await fill(page, url);
  await page
    .getByRole("textbox", { name: "店名（任意）" })
    .fill("喫茶うみかぜ");
  await press(page, "保存する");
  await expect(sheet(page)).toHaveCount(0);
  await expect(page.getByText("自分のリストに保存しました")).toBeVisible();
  const card = page.getByRole("article");
  await expect(card).toContainText("喫茶 うみかぜ");
  await expect(card).toContainText("カフェ・スイーツ · 登録待ち");
  await expect(card).toContainText("薬院1-1-1");

  const other = await (await browser.newContext()).newPage();
  await other.goto("/saves");
  await saveByUrl(other, url);
  await expect(other).toHaveURL(/\/stores\//);
  await expect(
    other.getByRole("heading", { level: 1, name: "喫茶 うみかぜ" }),
  ).toBeVisible();
  await expect(
    other.getByRole("button", { name: "保存済み（保存を解除）" }),
  ).toBeVisible();
  await other.context().close();

  // Nothing new is saved the second time.
  await page.goto("/saves");
  await saveByUrl(page, url);
  await expect(sheet(page)).toContainText("すでに保存済みです");
  await press(page, "お店のページを開く");
  await expect(page).toHaveURL(/\/stores\//);
});

test("a store of which nothing is known waits in the saves", async ({
  page,
}) => {
  await page.goto("/saves?categories=bar");
  await saveByUrl(page, newUrl("unknown"));
  await expect(page.getByText("自分のリストに保存しました")).toBeVisible();
  await expect(page).toHaveURL("/saves");
  await expect(page.getByRole("article")).toContainText("instagram.com");
  await expect(page.getByRole("article")).toContainText("登録待ち");
});

test("a store saved long ago is shown among the saves", async ({ page }) => {
  const url = newUrl("old");
  await page.goto("/saves");
  await saveByUrl(page, url);
  await expect(page.getByRole("article")).toHaveCount(1);
  for (let count = 2; count <= 8; count++) {
    await saveByUrl(page, newUrl(`later${count}`));
    await expect(page.getByRole("article")).toHaveCount(count);
  }
  const old = page.getByRole("article").last();
  await expect(old).not.toBeInViewport();

  await saveByUrl(page, url);
  await press(page, "保存を見る");
  await expect(old).toBeInViewport({ ratio: 1 });

  // Again, from the place in the list where the user went.
  await page.evaluate(() => scrollTo(0, 0));
  await expect(old).not.toBeInViewport();
  await saveByUrl(page, url);
  await press(page, "保存を見る");
  await expect(old).toBeInViewport({ ratio: 1 });

  // From a screen that has not loaded the saves.
  for (const path of ["/", "/visits"]) {
    await page.goto(path);
    await saveByUrl(page, url);
    await press(page, "保存を見る");
    await expect(old).toBeInViewport({ ratio: 1 });
  }

  // Coming back keeps the place that was left.
  await page.evaluate(() => scrollTo(0, 300));
  await page.getByRole("link", { name: "アカウント" }).click();
  await expect(page).toHaveURL("/account");
  await page.goBack();
  await expect(page.getByRole("article")).toHaveCount(8);
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(300);
});

test("a failed save keeps the input, and can be sent again", async ({
  page,
}) => {
  await page.goto("/saves");
  await page.route(SERVER_FUNCTIONS, (route) => route.abort());
  await saveByUrl(page, newUrl("retry"));
  await expect(sheet(page)).toContainText("通信できません");
  await page.unroute(SERVER_FUNCTIONS);
  await press(page, "もう一度保存する");
  await expect(page.getByText("自分のリストに保存しました")).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(1);
});

test("the sheet can't be left while it saves", async ({ page }) => {
  await page.goto("/saves");
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(SERVER_FUNCTIONS, async (route) => {
    await held;
    await route.continue();
  });
  await saveByUrl(page, newUrl("busy"));
  await expect(page.getByRole("button", { name: "保存中…" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(sheet(page)).toContainText("保存中…");
  release();
  await expect(sheet(page)).toHaveCount(0);
});

test("a store that has withdrawn is refused without showing it", async ({
  page,
}) => {
  await page.goto("/saves");
  await saveByUrl(page, "https://instagram.com/withdrawn.example");
  await expect(sheet(page)).toContainText("保存できません");
  await expect(sheet(page)).not.toContainText("掲載をやめた店");
  await press(page, "周辺に戻る");
  await expect(page).toHaveURL(/\/(\?.*)?$/);
});

test("the sheet closes to the screen it was opened on, and fits every width", async ({
  page,
}) => {
  await enterAs(page.context(), "sample-regular");
  await page.goto("/saves");
  const fits = async () => {
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: HEIGHT });
      expect(await layoutProblems(page), `${width}`).toEqual([]);
    }
  };
  await press(page, "URLで保存");
  await fits();
  await page.keyboard.press("Escape");
  await expect(sheet(page)).toHaveCount(0);
  await expect(page).toHaveURL("/saves");
  await expect(page.getByRole("button", { name: "URLで保存" })).toBeFocused();

  await saveByUrl(page, "https://mizune.example");
  await expect(sheet(page)).toContainText("すでに保存済みです");
  await fits();
});
