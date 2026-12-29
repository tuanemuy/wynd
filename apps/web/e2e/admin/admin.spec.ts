import { type Browser, expect, type Page, test } from "@playwright/test";
import { HEIGHT, layoutProblems, WIDTHS } from "../support/places";
import { enterAs } from "../support/users";

const ADMIN = "sample-admin";
const REVIEW = "/admin/stores";

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const dialog = (page: Page) => page.locator("dialog[open]");
/** The button of the open sheet or dialog. */
const answer = (page: Page, name: string) =>
  dialog(page).getByRole("button", { name, exact: true });
const search = (page: Page) =>
  page.getByRole("textbox", { name: "店名・リンクで検索" });
const row = (page: Page, name: string | RegExp) =>
  page.getByRole("link", { name });
const heading = (page: Page, name: string) =>
  page.getByRole("heading", { level: 1, name });

async function adminPage(browser: Browser): Promise<Page> {
  const context = await browser.newContext({ serviceWorkers: "block" });
  await enterAs(context, ADMIN);
  return context.newPage();
}

let count = 0;
/** A URL that no other test and no earlier run uses. */
const newUrl = () =>
  `https://e2e-${Date.now()}-${test.info().parallelIndex}-${++count}.example`;

/** Adds a store as an admin, and opens it. */
async function addStore(page: Page, url = newUrl()): Promise<string> {
  await page.goto("/admin");
  await button(page, "URLからお店を追加").click();
  await page.getByLabel("お店のSNS・サイトのURL").fill(url);
  await answer(page, "お店を追加").click();
  await expect(heading(page, "Listing review")).toBeVisible();
  return new URL(page.url()).pathname;
}

/** Fills in what the store lacks, and lists it. */
async function register(page: Page, name: string): Promise<void> {
  await button(page, "入力して登録").click();
  await page.getByLabel("店名").fill(name);
  await page.getByLabel("住所").fill("神戸市中央区海岸通１ー２");
  await button(page, "カテゴリーを選択").click();
  await dialog(page).getByLabel("ごはん").check();
  await answer(page, "決定").click();
  await button(page, "登録する").click();
  await expect(page.getByText("掲載中", { exact: true })).toBeVisible();
}

test.describe("without the rights of an admin", () => {
  for (const user of ["sample-regular", null]) {
    test(`${user ?? "a visitor"} sees nothing`, async ({ page }) => {
      if (user) await enterAs(page.context(), user);
      for (const path of ["/admin", "/admin?q=なぎ", `${REVIEW}/seed-nagi`]) {
        await page.goto(path);
        await expect(
          page.getByRole("heading", { name: "Admin access required" }),
        ).toBeVisible();
        expect(await page.content()).not.toContain("港の喫茶");
      }
      await page.getByRole("link", { name: "アカウントを開く" }).click();
      await expect(page).toHaveURL("/account");
    });
  }
});

test("the admin finds what waits, and opens it", async ({ browser }) => {
  const page = await adminPage(browser);
  await page.goto("/admin");
  await expect(
    row(page, "菓子工房 いろは 確認待ち · 御幸町通三条上る"),
  ).toBeVisible();
  await expect(
    row(page, "活版舎 かすみ 住所待ち · @kasumi.example"),
  ).toBeVisible();
  await expect(row(page, "@nameless.example 住所待ち")).toBeVisible();
  await expect(row(page, /^雨音レコード レビュー待ち/)).toBeVisible();
  await row(page, "洋食 みなと その他 · 12月10日 12:00").click();
  await expect(page).toHaveURL(`${REVIEW}/seed-minato`);
  await expect(page.getByText("掲載中 · 公式確認済み")).toBeVisible();
  await button(page, "戻る").click();
  await expect(heading(page, "Listings")).toBeVisible();
});

test("the admin searches by name and by link, and closes the search", async ({
  browser,
}) => {
  const page = await adminPage(browser);
  await page.goto("/admin");
  await search(page).fill("しおり");
  const found = row(page, /^本の宿 しおり 掲載をやめた · 神戸市中央区 北野町$/);
  await expect(found).toBeVisible();
  await expect(page.getByText("1件", { exact: true })).toBeVisible();
  await found.click();
  await button(page, "戻る").click();
  await expect(search(page)).toHaveValue("しおり");

  await search(page).fill("https://www.instagram.com/maruta.example/");
  await expect(row(page, /^古道具 まるた 登録しない/)).toBeVisible();
  await search(page).fill("そんな店はない");
  await expect(page.getByText("No matching places")).toBeVisible();
  await expect(search(page)).toHaveValue("そんな店はない");
  await button(page, "検索を閉じる").click();
  await expect(search(page)).toHaveValue("");
  await expect(page.getByText("Pending review")).toBeVisible();
  await expect(page).toHaveURL("/admin");
});

test("a store is added by its URL, once, and registered with its facts", async ({
  browser,
}) => {
  const page = await adminPage(browser);
  await page.goto("/admin");
  await button(page, "URLからお店を追加").click();
  await page.getByLabel("お店のSNS・サイトのURL").fill("https://tabelog.com/1");
  await answer(page, "お店を追加").click();
  await expect(
    page.getByText("地図や口コミサイトのURLは使えません。"),
  ).toBeVisible();

  const url = newUrl();
  const path = await addStore(page, url);
  await expect(page.getByText("登録済みのお店を開きます")).toHaveCount(0);
  await expect(page.getByText("住所を入力してください")).toBeVisible();
  expect(await addStore(page, url)).toBe(path);
  await expect(page.getByText("登録済みのお店を開きます")).toBeVisible();

  await button(page, "入力して登録").click();
  await page.getByLabel("店名").fill("港の食堂");
  await page.getByLabel("住所").fill("兵庫県神戸市中央区海岸通9-9");
  await button(page, "登録する").click();
  await expect(page.getByText("登録にはカテゴリーが必要です。")).toBeVisible();
  await button(page, "カテゴリーを選択").click();
  await dialog(page).getByLabel("ごはん").check();
  await answer(page, "決定").click();
  await button(page, "登録する").click();
  await expect(
    page.getByText("住所が見つかりません。番地まで入力してください。"),
  ).toBeVisible();
  await page.getByLabel("住所").fill("神戸市中央区元町通3 2F");
  await button(page, "登録する").click();

  await expect(page.getByText("掲載中", { exact: true })).toBeVisible();
  await expect(button(page, "お店をまとめる")).toBeVisible();
  await page.goto(path.replace("/admin", ""));
  await expect(heading(page, "港の食堂")).toBeVisible();
});

test("a listed store is corrected, closed, reopened and taken away", async ({
  browser,
}) => {
  const page = await adminPage(browser);
  const path = await addStore(page);
  const publicPath = path.replace("/admin", "");
  await register(page, "直す前の店");

  await page
    .getByRole("button", { name: /店名・住所・カテゴリーを編集/ })
    .click();
  await expect(heading(page, "Edit details")).toBeVisible();
  await page.getByLabel("店名").fill("やめる店");
  await button(page, "キャンセル").click();
  await expect(page.getByText("直す前の店")).toBeVisible();
  await page
    .getByRole("button", { name: /店名・住所・カテゴリーを編集/ })
    .click();
  await page.getByLabel("店名").fill("直した店");
  // The data has it as 「南一条西二丁目3」.
  await page.getByLabel("住所").fill("札幌市中央区南1条西2-3 4F");
  await button(page, "保存する").click();
  await expect(heading(page, "Listing review")).toBeVisible();
  await expect(page.getByText("札幌市中央区南1条西2-3 4F")).toBeVisible();
  await expect(page.getByText("直した店")).toBeVisible();

  await button(page, "掲載の変更").click();
  await answer(page, "閉店にする").click();
  await answer(page, "閉店にする").click();
  await expect(page.getByText("閉店", { exact: true })).toBeVisible();
  await button(page, "営業中に戻す").click();
  await expect(page.getByText("掲載中", { exact: true })).toBeVisible();

  await button(page, "掲載の変更").click();
  await answer(page, "登録しない").click();
  await answer(page, "登録しない").click();
  await expect(
    page.getByText("内容を確認してから再登録できます。"),
  ).toBeVisible();
  expect((await page.request.get(publicPath)).status()).toBe(404);
  await button(page, "登録する").click();
  await expect(page.getByText("掲載中", { exact: true })).toBeVisible();
  expect((await page.request.get(publicPath)).status()).toBe(200);
});

test("what a store lacks is told as soon as it can't be registered", async ({
  browser,
}) => {
  const page = await adminPage(browser);
  await page.goto(`${REVIEW}/seed-atelier`);
  await button(page, "登録する").click();
  await expect(heading(page, "Add a place")).toBeVisible();
  await expect(page.getByRole("alert").first()).toBeVisible();
});

test("two admins do not undo each other", async ({ browser }) => {
  const [first, second] = [await adminPage(browser), await adminPage(browser)];
  const path = await addStore(first);
  await register(first, "ふたりで直す店");
  await second.goto(path);
  await expect(second.getByText("ふたりで直す店")).toBeVisible();

  await button(first, "掲載の変更").click();
  await answer(first, "閉店にする").click();
  await answer(first, "閉店にする").click();
  await expect(button(first, "営業中に戻す")).toBeVisible();

  await button(second, "掲載の変更").click();
  await answer(second, "登録しない").click();
  await answer(second, "登録しない").click();
  await expect(second.getByText("ほかの人が情報を更新しました")).toBeVisible();
  await expect(second.getByText("掲載中", { exact: true })).toBeVisible();
  await button(second, "再読み込み").click();
  await expect(button(second, "営業中に戻す")).toBeVisible();
});

test("a form that someone overtook starts anew, and undoes nothing", async ({
  browser,
}) => {
  const [first, second] = [await adminPage(browser), await adminPage(browser)];
  const path = await addStore(first);
  await register(first, "先に開いた店");
  const name = second.getByLabel("店名");
  await second.goto(`${path}?task=edit`);
  await expect(name).toHaveValue("先に開いた店");

  await first.goto(`${path}?task=edit`);
  await first.getByLabel("店名").fill("後から直した店");
  await button(first, "保存する").click();
  await expect(heading(first, "Listing review")).toBeVisible();

  await second.getByLabel("住所").fill("神戸市中央区元町通3");
  await button(second, "保存する").click();
  await expect(second.getByText("ほかの人が情報を更新しました")).toBeVisible();
  await button(second, "再読み込み").click();
  await expect(name).toHaveValue("後から直した店");
  await second.getByLabel("住所").fill("神戸市中央区元町通3");
  await button(second, "保存する").click();
  await expect(heading(second, "Listing review")).toBeVisible();
  await expect(heading(second, "Listing review")).toBeFocused();
  await expect(second.getByText("後から直した店")).toBeVisible();
});

test("an admin hears that the store was merged meanwhile", async ({
  browser,
}) => {
  const [first, second] = [await adminPage(browser), await adminPage(browser)];
  const name = `残る店 ${Date.now()}`;
  const target = await addStore(first);
  await register(first, name);
  const source = await addStore(first);
  await second.goto(source);
  await expect(button(second, "入力して登録")).toBeVisible();

  await first.goto(`${source}?task=merge&q=${encodeURIComponent(name)}`);
  await button(first, "このお店にまとめる").click();
  await answer(first, "まとめる").click();
  await expect(first).toHaveURL(target);

  await button(second, "掲載の変更").click();
  await answer(second, "登録しない").click();
  await answer(second, "登録しない").click();
  await expect(second.getByText("ほかの人が情報を更新しました")).toBeVisible();
  await expect(second).toHaveURL(source);
  await button(second, "再読み込み").click();
  await expect(second).toHaveURL(target);
});

test("a duplicate is merged, and leads to the store that stays", async ({
  browser,
}) => {
  const page = await adminPage(browser);
  const name = `正しい店 ${Date.now()}`;
  const target = await addStore(page);
  await register(page, name);
  const url = newUrl();
  const source = await addStore(page, url);
  await button(page, "掲載の変更").click();
  await answer(page, "お店をまとめる").click();
  await expect(heading(page, "Merge places")).toBeVisible();

  await search(page).fill(url);
  await button(page, "このお店にまとめる").click();
  await expect(page.getByText("同じお店にはまとめられません")).toBeVisible();
  await button(page, "選び直す").click();
  await expect(search(page)).toBeFocused();
  await search(page).fill(name);
  await expect(page.getByRole("radio", { name })).toBeChecked();
  await button(page, "このお店にまとめる").click();
  await answer(page, "まとめる").click();

  await expect(page).toHaveURL(target);
  await expect(page.getByRole("link", { name: /^公式サイト/ })).toHaveCount(2);
  await page.goto(source);
  await expect(page).toHaveURL(target);
  await page.goto(source.replace("/admin", ""));
  await expect(page).toHaveURL(target.replace("/admin", ""));

  await page.goto(target);
  await button(page, "リンクを管理").click();
  await answer(page, `公式サイト ${new URL(url).host}を外す`).click();
  await answer(page, "外す").click();
  await expect(page.getByRole("link", { name: /^公式サイト/ })).toHaveCount(1);
});

test("a report of a visitor is closed by an admin", async ({
  browser,
  page: visitor,
}) => {
  const page = await adminPage(browser);
  const path = await addStore(page);
  const name = `報告される店 ${Date.now()}`;
  await register(page, name);

  await visitor.goto(path.replace("/admin", ""));
  await button(visitor, "その他の操作").click();
  await answer(visitor, "誤りを報告する").click();
  await answer(visitor, "報告を送る").click();
  await expect(visitor.getByText("報告の種類を選んでください。")).toBeVisible();
  await dialog(visitor).getByLabel("閉店している").check();
  await answer(visitor, "報告を送る").click();
  await expect(visitor.getByText("ご報告ありがとうございます")).toBeVisible();
  expect(await visitor.context().cookies()).toEqual([]);

  const other = await adminPage(browser);
  await other.goto(path);
  await expect(button(other, "対応しない")).toBeVisible();
  await page.reload();
  await button(page, "処理済みにする").click();
  await answer(page, "処理済みにする").click();
  await expect(page.getByText("Open reports")).toHaveCount(0);
  await button(other, "対応しない").click();
  await answer(other, "対応しない").click();
  await expect(
    other.getByText("この報告はすでに処理されています"),
  ).toBeVisible();
  await expect(other.getByText("Open reports")).toHaveCount(0);

  // The visitor still looks at the store when it is taken away.
  await button(page, "掲載の変更").click();
  await answer(page, "登録しない").click();
  await answer(page, "登録しない").click();
  await expect(button(page, "登録する")).toBeVisible();
  await button(visitor, "その他の操作").click();
  await answer(visitor, "誤りを報告する").click();
  await dialog(visitor).getByLabel("お店ではない").check();
  await answer(visitor, "報告を送る").click();
  await expect(visitor.getByText("報告を送れませんでした")).toBeVisible();
  await button(visitor, "再読み込み").click();
  await expect(
    visitor.getByText("掲載が終了したか、リンクが無効です。"),
  ).toBeVisible();
});

test("the owner's store stays out of the reach of the admin", async ({
  browser,
}) => {
  const page = await adminPage(browser);
  await page.goto(`${REVIEW}/seed-minato`);
  await button(page, "リンクを管理").click();
  await answer(page, "Instagramを外す").click();
  await answer(page, "外す").click();
  await expect(
    page.getByText("本人確認に使ったリンクは外せません"),
  ).toBeVisible();
  await page.goto(`${REVIEW}/seed-shiori`);
  await button(page, "掲載の変更").click();
  await answer(page, "閉店にする").click();
  await answer(page, "閉店にする").click();
  await expect(
    page.getByText("掲載をやめたお店は閉店にできません"),
  ).toBeVisible();
});

const SCREENS: [string, string[]][] = [
  ["/admin", []],
  ["/admin", ["URLからお店を追加"]],
  ["/admin?q=水音", []],
  ["/admin?q=そんな店はない", []],
  [`${REVIEW}/seed-nagi`, []],
  [`${REVIEW}/seed-nagi`, ["掲載の変更"]],
  [`${REVIEW}/seed-nagi`, ["リンクを管理"]],
  [`${REVIEW}/seed-nagi`, ["処理済みにする"]],
  [`${REVIEW}/seed-long-name`, []],
  [`${REVIEW}/seed-long-name?task=edit`, []],
  [`${REVIEW}/seed-long-name?task=edit`, ["ごはん"]],
  [`${REVIEW}/seed-nagi-copy?task=merge&q=みなも`, []],
  [`${REVIEW}/no-such-store`, []],
];

for (const width of WIDTHS) {
  test(`the screens fit a width of ${width}, also with what is on top`, async ({
    browser,
  }) => {
    const page = await adminPage(browser);
    await page.setViewportSize({ width, height: HEIGHT });
    for (const [path, steps] of SCREENS) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      for (const step of steps) {
        await page.getByRole("button", { name: step }).first().click();
      }
      expect(await layoutProblems(page), `${path} ${steps}`).toEqual([]);
    }
  });
}
