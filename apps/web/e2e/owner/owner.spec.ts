import { type Browser, expect, type Page, test } from "@playwright/test";
import {
  HEIGHT,
  layoutProblems,
  SERVER_FUNCTIONS,
  WIDTHS,
} from "../support/places";
import { enterAs } from "../support/users";

const ADDRESS = "神戸市中央区海岸通１ー２";

const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: true });
const link = (page: Page, name: string) =>
  page.getByRole("link", { name, exact: true });
const dialog = (page: Page) => page.locator("dialog[open]");
/** The button of the open sheet or dialog. */
const answer = (page: Page, name: string) =>
  dialog(page).getByRole("button", { name, exact: true });
const heading = (page: Page, name: string) =>
  page.getByRole("heading", { name, exact: true });
const save = (page: Page) =>
  Promise.all([
    page.waitForResponse(SERVER_FUNCTIONS),
    button(page, "保存する").click(),
  ]);

/** Confirms a change, which the screen shows before the server has made it. */
const confirm = (page: Page, name: string) =>
  Promise.all([
    page.waitForResponse(SERVER_FUNCTIONS),
    answer(page, name).click(),
  ]);

let count = 0;
/** An account that no other test and no earlier run uses. */
const newHandle = () =>
  `e2e${Date.now()}${test.info().parallelIndex}${++count}`;

type Answer =
  | "許可する"
  | "個人アカウントで許可する"
  | "プロアカウントではないと断られる"
  | "キャンセル"
  | "つながらない";

/** Answers on the page that stands in for that of Instagram. */
async function answerInstagram(
  page: Page,
  handle: string,
  choice: Answer = "許可する",
  accountId = "",
): Promise<void> {
  await expect(heading(page, "見本の同意画面")).toBeVisible();
  await page.getByLabel("ユーザー名").fill(handle);
  await page.getByLabel(/^アカウントのID/).fill(accountId);
  await button(page, choice).click();
  await expect(page).toHaveURL(/\/owner(\?failed=\w+)?$/);
}

async function signIn(page: Page, handle: string, accountId?: string) {
  await page.goto("/owner/signin");
  await answerInstagram(page, handle, "許可する", accountId);
}

/** Signs in as an owner whose store is not registered, and registers it. */
async function ownStore(page: Page, handle: string, name: string) {
  await signIn(page, handle);
  await button(page, "登録内容を確認").click();
  await page.getByLabel("店名").fill(name);
  await page.getByLabel("住所").fill(ADDRESS);
  await button(page, "登録する").click();
  await expect(page.getByText("掲載中 · 公式確認済み")).toBeVisible();
}

const pathOfStore = async (page: Page) =>
  (await link(page, "ページを見る").getAttribute("href")) ?? "";

async function anotherDevice(browser: Browser): Promise<Page> {
  const context = await browser.newContext({ serviceWorkers: "block" });
  return context.newPage();
}

/** Opens what can be done with the state of the store. */
const openStates = (page: Page) =>
  button(page, "掲載と本人確認のメニュー").click();

test("an owner registers the store, and people see its page", async ({
  browser,
  page,
}) => {
  await page.goto("/stores/seed-mizune");
  await button(page, "その他の操作").click();
  await answer(
    page,
    "店舗ページを編集 オーナーの方はInstagramで本人確認",
  ).click();
  await expect(page).toHaveURL("/owner?store=seed-mizune");
  await expect(
    page.getByRole("region", { name: "共有プレビュー" }),
  ).toContainText("喫茶 水音");
  await link(page, "Instagramでログイン").click();
  const handle = newHandle();
  await answerInstagram(page, handle);

  await expect(page.getByText("未登録")).toBeVisible();
  await button(page, "登録内容を確認").click();
  await expect(heading(page, "Add a place")).toBeVisible();
  // Leaving the form registers nothing.
  await button(page, "キャンセル").click();
  await expect(page.getByText("未登録")).toBeVisible();
  await button(page, "登録内容を確認").click();
  await button(page, "登録する").click();
  await expect(page.getByText("店名を入力してください。")).toBeVisible();

  await page.getByLabel("店名").fill("港の古書店");
  await page.getByLabel("住所").fill("どこにもない場所");
  await button(page, "登録する").click();
  await expect(page.getByText("住所が見つかりません。")).toBeVisible();
  await expect(page.getByLabel("店名")).toHaveValue("港の古書店");
  await page.getByLabel("住所").fill(ADDRESS);
  await button(page, "その他").click();
  await dialog(page).getByLabel("買い物").check();
  await answer(page, "決定").click();
  await button(page, "登録する").click();

  await expect(page.getByText("掲載中 · 公式確認済み")).toBeVisible();
  await expect(page).toHaveURL("/owner");
  await button(page, "共有する").click();
  await expect(answer(page, "リンクをコピー")).toBeVisible();
  await answer(page, "閉じる").click();

  const visitor = await anotherDevice(browser);
  await visitor.goto(await pathOfStore(page));
  await expect(heading(visitor, "港の古書店")).toBeVisible();
  await expect(visitor.getByText("公式確認済み")).toBeVisible();
  await expect(visitor.getByText(`@${handle}`)).toBeVisible();
});

for (const [choice, title] of [
  ["キャンセル", "Connection canceled"],
  ["個人アカウントで許可する", "Pro account required"],
  ["プロアカウントではないと断られる", "Pro account required"],
  ["つながらない", "Instagram unavailable"],
] as const) {
  test(`the sign-in is tried again after: ${choice}`, async ({ page }) => {
    const handle = newHandle();
    await page.goto("/account");
    await button(page, /^店舗ページを編集/).click();
    await expect(heading(page, "Owner verification")).toBeVisible();
    await link(page, "Instagramでログイン").click();
    await answerInstagram(page, handle, choice);
    await expect(heading(page, title)).toBeVisible();
    await link(page, "本人確認をやり直す").click();
    await answerInstagram(page, handle);
    await expect(page.getByText("未登録")).toBeVisible();
    await link(page, "アカウントへ").click();
    await expect(page).toHaveURL("/account");
  });
}

test("a way back that someone else left for signs nobody in", async ({
  browser,
  page,
}) => {
  const attacker = (await browser.newContext()).request;
  const answered = { maxRedirects: 0 };
  const left = await attacker.get("/owner/signin", answered);
  const consent = new URL(left.headers().location ?? "");
  const back = await attacker.post("/dev/instagram", {
    ...answered,
    form: {
      state: consent.searchParams.get("state") ?? "",
      handle: newHandle(),
      accountId: "",
      answer: "allow",
    },
  });
  await page.goto(back.headers().location ?? "");
  await expect(heading(page, "Connection canceled")).toBeVisible();
  await expect(page.getByText("Instagramでログイン中")).toHaveCount(0);
});

test("an owner corrects the facts", async ({ page }) => {
  await ownStore(page, newHandle(), "直す前の店");
  const path = await pathOfStore(page);
  await button(page, /^基本情報を編集/).click();
  await page.getByLabel("店名").fill("");
  await button(page, "保存する").click();
  await expect(page.getByText("店名を入力してください。")).toBeVisible();
  await page.getByLabel("店名").fill("捨てる名前");
  await button(page, "キャンセル").click();
  await expect(
    page.getByRole("heading", { level: 1, name: "直す前の店" }),
  ).toBeVisible();

  await button(page, /^基本情報を編集/).click();
  await expect(page.getByLabel("店名")).toHaveValue("直す前の店");
  await page.getByLabel("店名").fill("直した店");
  await page.getByLabel("住所").fill("どこにもない場所");
  await save(page);
  await expect(page.getByText("住所が見つかりません。")).toBeVisible();
  await page.getByLabel("住所").fill(ADDRESS);
  await save(page);
  await expect(
    page.getByRole("heading", { level: 1, name: "直した店" }),
  ).toBeVisible();
  await page.goto(path);
  await expect(heading(page, "直した店")).toBeVisible();
});

test("a step opened by its address leads back to the store, and then to the account", async ({
  page,
}) => {
  await ownStore(page, newHandle(), "戻る先の店");
  for (const task of ["edit", "photo"]) {
    const tab = await page.context().newPage();
    await tab.goto(`/owner?task=${task}`);
    await link(tab, "お店へ").click();
    await expect(heading(tab, "戻る先の店")).toBeFocused();
    await expect(tab).toHaveURL(/\/owner$/);
    await link(tab, "アカウントへ").click();
    await expect(tab).toHaveURL(/\/account$/);
    await tab.close();
  }
});

test("a conflict of the sign-in is told once", async ({ page }) => {
  const name = "競合の店";
  await ownStore(page, newHandle(), name);
  await openStates(page);
  await answer(page, "本人確認を解除").click();
  await confirm(page, "解除する");
  await expect(button(page, "本人確認する")).toBeVisible();

  const told = page.getByText("本人確認できませんでした");
  await page.goto("/owner?failed=conflict");
  await expect(told).toBeVisible();
  await expect(page).toHaveURL(/\/owner$/);
  await button(page, "本人確認する").click();
  await expect(heading(page, name)).toBeFocused();
  await openStates(page);
  await answer(page, "本人確認を解除").click();
  await confirm(page, "解除する");
  await expect(button(page, "本人確認する")).toBeVisible();
  await expect(told).toHaveCount(0);
});

/** A picture as large as that of a phone. */
const picture = async (page: Page, color: string): Promise<Buffer> =>
  Buffer.from(
    await page.evaluate(async (fill) => {
      const canvas = document.createElement("canvas");
      [canvas.width, canvas.height] = [4000, 3000];
      const context = canvas.getContext("2d");
      if (!context) throw new Error("No canvas");
      context.fillStyle = fill;
      context.fillRect(0, 0, 4000, 3000);
      return canvas.toDataURL("image/png").split(",")[1] ?? "";
    }, color),
    "base64",
  );

test("an owner chooses the photo, replaces it and takes it away", async ({
  page,
}) => {
  await ownStore(page, newHandle(), "写真の店");
  const path = await pathOfStore(page);
  await button(page, "写真を編集").click();
  const photo = page.getByRole("img", { name: "写真の店の写真" });
  const choose = (name: string, buffer: Buffer) =>
    page
      .getByLabel("写真のファイル")
      .setInputFiles({ name, mimeType: "image/png", buffer });

  await expect(button(page, "写真を選ぶ")).toBeVisible();
  await choose("broken.png", Buffer.from("not an image"));
  await expect(
    page.getByText("画像の形式やサイズを確認してください"),
  ).toBeVisible();
  await expect(photo).toHaveCount(0);
  // Otherwise the browser would not tell when the same file is chosen again.
  await expect(page.getByLabel("写真のファイル")).toHaveJSProperty("value", "");

  await choose("first.png", await picture(page, "teal"));
  await expect(photo).toHaveAttribute("src", /^\/images\//);
  const first = await photo.getAttribute("src");
  expect(
    await photo.evaluate(async (image: HTMLImageElement) => {
      await image.decode();
      return [image.naturalWidth, image.naturalHeight];
    }),
  ).toEqual([1600, 1200]);

  await choose("second.png", await picture(page, "tomato"));
  await expect(photo).not.toHaveAttribute("src", first ?? "");
  await expect(photo).toHaveAttribute("src", /^\/images\//);
  await Promise.all([
    page.waitForResponse(SERVER_FUNCTIONS),
    button(page, "写真を外す").click(),
  ]);
  await expect(photo).toHaveCount(0);
  await expect(button(page, "写真を選ぶ")).not.toHaveAttribute(
    "aria-busy",
    "true",
  );
  await page.goto(path);
  await expect(heading(page, "写真の店")).toBeVisible();
  await expect(page.locator('main img[src^="/images/"]')).toHaveCount(0);
});

test("the photo goes from every screen when the verification is released", async ({
  browser,
  page,
}) => {
  await ownStore(page, newHandle(), "写真が外れる店");
  const path = await pathOfStore(page);
  await button(page, "写真を編集").click();
  await page.getByLabel("写真のファイル").setInputFiles({
    name: "photo.png",
    mimeType: "image/png",
    buffer: await picture(page, "teal"),
  });
  await expect(
    page.getByRole("img", { name: "写真が外れる店の写真" }),
  ).toHaveAttribute("src", /^\/images\//);

  const visitor = await anotherDevice(browser);
  const photos = visitor.locator('main img[src^="/images/"]');
  await visitor.goto(path);
  await Promise.all([
    visitor.waitForResponse(SERVER_FUNCTIONS),
    button(visitor, "チェックイン").click(),
  ]);
  const screens = [path, "/saves", "/visits"];
  for (const screen of screens) {
    await visitor.goto(screen);
    await expect(photos, screen).toHaveCount(1);
  }

  await page.goto("/owner");
  await openStates(page);
  await answer(page, "本人確認を解除").click();
  await confirm(page, "解除する");
  await expect(button(page, "本人確認する")).toBeVisible();
  for (const screen of screens) {
    await visitor.goto(screen);
    await expect(
      heading(visitor, "写真が外れる店")
        .or(visitor.getByRole("link", { name: "写真が外れる店" }))
        .first(),
    ).toBeVisible();
    await expect(photos, screen).toHaveCount(0);
  }
});

test("an owner closes, withdraws and releases the store", async ({
  browser,
  page,
}) => {
  const handle = newHandle();
  await ownStore(page, handle, "続く店");
  const path = await pathOfStore(page);
  const visitor = await anotherDevice(browser);

  await openStates(page);
  await answer(page, "閉店にする").click();
  await answer(page, "キャンセル").click();
  await expect(page.getByText("掲載中 · 公式確認済み")).toBeVisible();
  await openStates(page);
  await answer(page, "閉店にする").click();
  await confirm(page, "閉店にする");
  await expect(page.getByText("閉店 · 公式確認済み")).toBeVisible();
  await visitor.goto(path);
  await expect(visitor.getByText("このお店は閉店しました。")).toBeVisible();

  await openStates(page);
  await answer(page, "掲載をやめる").click();
  await confirm(page, "掲載をやめる");
  await expect(page.getByText("掲載をやめた · 公式確認済み")).toBeVisible();
  await expect(link(page, "ページを見る")).toHaveCount(0);
  expect((await visitor.goto(path))?.status()).toBe(404);

  // The store that was closed before comes back as closed.
  await button(page, "掲載を戻す").click();
  await expect(page.getByText("閉店 · 公式確認済み")).toBeVisible();
  await openStates(page);
  await answer(page, "営業中に戻す").click();
  await expect(page.getByText("掲載中 · 公式確認済み")).toBeVisible();

  await openStates(page);
  await answer(page, "掲載をやめる").click();
  await confirm(page, "掲載をやめる");
  await openStates(page);
  await answer(page, "本人確認を解除").click();
  await answer(page, "解除する").click();
  await expect(page.getByText("本人確認前")).toBeVisible();
  await expect(page.getByText("掲載をやめたお店")).toBeVisible();
  // The sign-in verifies the store that is left withdrawn.
  await signIn(page, handle);
  await expect(page.getByText("掲載をやめた · 公式確認済み")).toBeVisible();
  await button(page, "掲載を戻す").click();
  await expect(page.getByText("掲載中 · 公式確認済み")).toBeVisible();

  await openStates(page);
  await answer(page, "本人確認を解除").click();
  await answer(page, "解除する").click();
  await expect(button(page, "本人確認する")).toBeVisible();
  await visitor.goto(path);
  await expect(heading(visitor, "続く店")).toBeVisible();
  await expect(visitor.getByText("公式確認済み")).toHaveCount(0);
  await button(page, "本人確認する").click();
  await expect(page.getByText("掲載中 · 公式確認済み")).toBeVisible();
});

test("two devices of an owner do not overwrite each other", async ({
  browser,
  page,
}) => {
  const handle = newHandle();
  await ownStore(page, handle, "二つの端末の店");
  const other = await anotherDevice(browser);
  await signIn(other, handle);
  await button(other, /^基本情報を編集/).click();
  await expect(other.getByLabel("店名")).toHaveValue("二つの端末の店");

  await button(page, /^基本情報を編集/).click();
  await page.getByLabel("店名").fill("先に直した店");
  await save(page);
  await other.getByLabel("店名").fill("後から直した店");
  await save(other);
  await expect(
    other.getByText("ほかの人がお店の情報を更新しました"),
  ).toBeVisible();
  await expect(other.getByLabel("店名")).toHaveValue("後から直した店");
  await button(other, "再読み込み").click();
  await expect(other.getByLabel("店名")).toHaveValue("先に直した店");

  await openStates(page);
  await answer(page, "本人確認を解除").click();
  await answer(page, "解除する").click();
  await expect(button(page, "本人確認する")).toBeVisible();
  await save(other);
  await expect(other.getByText("本人確認が解除されました")).toBeVisible();
  await button(other, "開き直す").click();
  await expect(button(other, "本人確認する")).toBeVisible();
});

test("an admin frees a store that someone else verified", async ({
  browser,
  page,
}) => {
  const handle = newHandle();
  const stranger = await anotherDevice(browser);
  await ownStore(stranger, handle, "取り違えた店");
  const path = await pathOfStore(stranger);

  await signIn(page, handle, `real-${handle}`);
  await expect(heading(page, "Already verified")).toBeVisible();
  await button(page, "管理者に知らせる").click();
  await expect(page.getByText("管理者に知らせました")).toBeVisible();

  const context = await browser.newContext({ serviceWorkers: "block" });
  await enterAs(context, "sample-admin");
  const admin = await context.newPage();
  await admin.goto(`/admin${path}`);
  await expect(admin.getByRole("heading", { name: "その他" })).toBeVisible();
  await button(admin, "本人確認を外す").click();
  await answer(admin, "外す").click();
  await expect(button(admin, "お店をまとめる")).toBeVisible();

  await link(page, "本人確認をやり直す").click();
  await answerInstagram(page, handle, "許可する", `real-${handle}`);
  await expect(page.getByText("掲載中 · 公式確認済み")).toBeVisible();
  // The stranger has lost the store.
  await button(stranger, /^基本情報を編集/).click();
  await save(stranger);
  await expect(stranger.getByText("本人確認が解除されました")).toBeVisible();
});

test("an owner whose sign-in ended signs in again", async ({ page }) => {
  const handle = newHandle();
  await ownStore(page, handle, "期限の店");
  await page.context().clearCookies();
  await openStates(page);
  await answer(page, "閉店にする").click();
  await answer(page, "閉店にする").click();
  await expect(page.getByText("ログインの期限が切れました")).toBeVisible();
  await link(page, "Instagramでログイン").click();
  await answerInstagram(page, handle);
  await expect(page.getByText("掲載中 · 公式確認済み")).toBeVisible();
});

test("a failure on the way takes the change back", async ({ page }) => {
  await ownStore(page, newHandle(), "つながらない店");
  await page.route(SERVER_FUNCTIONS, (route) => route.abort());
  await openStates(page);
  await answer(page, "閉店にする").click();
  await answer(page, "閉店にする").click();
  await expect(page.getByText("お店を更新できませんでした")).toBeVisible();
  await expect(page.getByText("掲載中 · 公式確認済み")).toBeVisible();
  await page.unroute(SERVER_FUNCTIONS);
  await button(page, "再読み込み").click();
  await expect(page.getByText("掲載中 · 公式確認済み")).toBeVisible();
});

for (const width of WIDTHS) {
  test(`every screen of an owner fits ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: HEIGHT });
    const fits = async () => expect(await layoutProblems(page)).toEqual([]);
    const NAME = "とても長い名前のお店".repeat(5);
    const handle = `${newHandle()}_long_handle`;

    await page.goto("/stores/seed-long-name");
    await button(page, "その他の操作").click();
    await fits();
    await answer(
      page,
      "店舗ページを編集 オーナーの方はInstagramで本人確認",
    ).click();
    await expect(link(page, "Instagramでログイン")).toBeVisible();
    await fits();
    await link(page, "Instagramでログイン").click();
    await answerInstagram(page, handle, "キャンセル");
    await expect(heading(page, "Connection canceled")).toBeVisible();
    await fits();

    await signIn(page, handle);
    await expect(page.getByText("未登録")).toBeVisible();
    await fits();
    await button(page, "登録内容を確認").click();
    await page.getByLabel("店名").fill(NAME);
    await page.getByLabel("住所").fill(ADDRESS);
    await fits();
    await button(page, "登録する").click();
    await expect(page.getByText("掲載中 · 公式確認済み")).toBeVisible();
    await fits();
    await openStates(page);
    await fits();
    await answer(page, "閉店にする").click();
    await fits();
    await answer(page, "キャンセル").click();
    await button(page, /^基本情報を編集/).click();
    await expect(heading(page, "Edit details")).toBeVisible();
    await fits();
    await button(page, "キャンセル").click();
    await button(page, "写真を編集").click();
    await expect(heading(page, "Preview photo")).toBeVisible();
    await fits();

    await signIn(page, handle, "another");
    await expect(heading(page, "Already verified")).toBeVisible();
    await fits();
  });
}
