import {
  type Browser,
  expect,
  type Page,
  type Request,
  test,
} from "@playwright/test";
import {
  HEIGHT,
  layoutProblems,
  SERVER_FUNCTIONS,
  WIDTHS,
} from "../support/places";
import { tokenOf } from "../support/users";

// Stores of the crowded town, whose numbers of people no other test looks at.
const FIRST = "/stores/seed-crowded-21";
const SECOND = "/stores/seed-crowded-22";

let count = 0;
/** An address that no other test and no earlier run uses. */
const newEmail = () =>
  `aoi-${Date.now()}-${test.info().parallelIndex}-${++count}@example.jp`;

const title = (page: Page) => page.getByRole("heading", { level: 2 });
const mailField = (page: Page) => page.getByLabel("メールアドレス");
const linkField = (page: Page) => page.getByLabel("ログイン用のリンク");
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const names = (page: Page) =>
  page.getByRole("list", { name: "保存したお店" }).getByRole("heading");
const account = (page: Page) =>
  page.getByRole("region", { name: "ログイン中のアカウント" });

async function askForLink(page: Page, email: string): Promise<string> {
  await page.goto("/account");
  await mailField(page).fill(email);
  await button(page, "ログイン用のリンクを送る").click();
  await expect(title(page)).toHaveText("Check your email");
  return linkIn(page, email);
}

/** The link of the last mail to the address. */
async function linkIn(page: Page, email: string): Promise<string> {
  const response = await page.request.get("/dev/mails", {
    params: { to: email.trim().toLowerCase() },
  });
  const [mail] = (await response.json()) as { text: string }[];
  const [link] = /http\S+/.exec(mail?.text ?? "") ?? [];
  if (!link) throw new Error(`No link was mailed to ${email}`);
  return link;
}

async function saveStore(page: Page, path: string): Promise<void> {
  await page.goto(path);
  // The button changes before the answer, and leaving the page would end it.
  const answer = page.waitForResponse(
    (response) => response.request().method() === "POST",
  );
  await button(page, "保存する").click();
  await (await answer).finished();
}

async function newDevice(browser: Browser): Promise<Page> {
  const context = await browser.newContext({ serviceWorkers: "block" });
  return context.newPage();
}

const logIn = async (page: Page, email: string) => {
  await page.goto(await askForLink(page, email));
  await expect(page).toHaveURL("/saves");
};

test("the link of a mail brings the records of each device to one account", async ({
  page,
  browser,
}) => {
  const email = newEmail();
  await saveStore(page, FIRST);
  const guestToken = await tokenOf(page.context());
  const link = await askForLink(page, ` ${email.toUpperCase()} `);

  // A check of the mail opens the link, and leaves it usable.
  const opened = await page.request.get(link);
  expect(opened.headers()).toMatchObject({
    "referrer-policy": "no-referrer",
    "cache-control": "no-store",
  });

  await page.goto(link);
  await expect(page).toHaveURL("/saves");
  await expect(names(page)).toHaveText(["見本の店 21"]);
  expect(await tokenOf(page.context())).not.toBe(guestToken);
  // Neither the link nor the screen of the guest is left behind.
  await page.goBack();
  await expect(page).toHaveURL("/account");
  await expect(account(page)).toContainText(email);
  await expect(account(page)).toContainText("保存1件");

  const other = await newDevice(browser);
  await saveStore(other, SECOND);
  await logIn(other, email);
  await expect(names(other)).toHaveText(["見本の店 22", "見本の店 21"]);
  await page.goto("/saves");
  await expect(names(page)).toHaveText(["見本の店 22", "見本の店 21"]);
  await other.context().close();
});

test("a used link can't be used again, and a new one can be asked for", async ({
  page,
  browser,
}) => {
  const email = newEmail();
  const link = await askForLink(page, email);
  await page.goto(link);
  await expect(page).toHaveURL("/saves");

  // Where it was used, the device is logged in, and nothing is wrong.
  await page.goto(link);
  await expect(page.getByText("すでにログインしています")).toBeVisible();
  await expect(page).toHaveURL("/account");
  await button(page, "閉じる").click();
  await expect(account(page)).toContainText(email);

  const other = await newDevice(browser);
  await other.goto(link);
  await expect(title(other)).toHaveText("Invalid link");
  await expect(other).toHaveURL("/account?link=invalid");
  await mailField(other).fill(email);
  await button(other, "リンクを送り直す").click();
  await expect(title(other)).toHaveText("Check your email");
  await expect(other).toHaveURL("/account");
  // The mail app may have ended the screen in the meantime.
  await other.reload();
  await expect(title(other)).toHaveText("Check your email");
  await other.goto(await linkIn(other, email));
  await expect(other).toHaveURL("/saves");
  await other.context().close();
});

test("a pasted link logs in, and another text is refused", async ({ page }) => {
  const email = newEmail();
  await saveStore(page, FIRST);
  const link = await askForLink(page, email);
  await linkField(page).fill("https://example.jp/");
  await button(page, "ログイン").click();
  await expect(page.getByRole("alert")).toHaveText(
    "メールにあるログイン用のリンクを貼り直してください。",
  );
  await expect(linkField(page)).toHaveValue("https://example.jp/");
  await linkField(page).fill(link);
  await button(page, "ログイン").click();
  await expect(page).toHaveURL("/saves");
  await expect(names(page)).toHaveText(["見本の店 21"]);
});

test("a mail that can't be sent, and a wrong address, are told", async ({
  page,
}) => {
  await page.goto("/account");
  await mailField(page).fill("aoi@");
  await button(page, "ログイン用のリンクを送る").click();
  await expect(page.getByRole("alert")).toHaveText(
    "正しいメールアドレスを入力してください。",
  );
  await mailField(page).fill("unavailable@example.com");
  await button(page, "ログイン用のリンクを送る").click();
  await expect(title(page)).toHaveText("Couldn’t send email");
  await mailField(page).fill(newEmail());
  await button(page, "リンクを送り直す").click();
  await expect(title(page)).toHaveText("Check your email");
});

test("after a logout, the device holds no records until the next login", async ({
  page,
}) => {
  const email = newEmail();
  await saveStore(page, FIRST);
  await logIn(page, email);
  await page.getByRole("link", { name: "アカウント" }).click();
  await button(page, "ログアウト").click();
  const dialog = page.getByRole("alertdialog", {
    name: "ログアウトしますか？",
  });
  await dialog.getByRole("button", { name: "キャンセル" }).click();
  await button(page, "ログアウト").click();
  await dialog.getByRole("button", { name: "ログアウト" }).click();
  await expect(title(page)).toHaveText("Sync your records");
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  expect(await tokenOf(page.context())).toBeNull();

  await page.goBack();
  await expect(page).toHaveURL("/saves");
  await expect(title(page)).toHaveText("No saved places yet");
  await page.getByRole("link", { name: "アカウント" }).click();
  await logIn(page, email);
  await expect(names(page)).toHaveText(["見本の店 21"]);
});

/** Holds every answer back, so that what is shown before it can be seen. */
const slowDown = (page: Page) =>
  page.route(SERVER_FUNCTIONS, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue();
  });
/** Notes the lists of stores shown from now on, even for a moment. */
const noteStores = (page: Page) =>
  page.evaluate(() => {
    const seen = new Set<string>();
    Object.assign(window, { seenStores: seen });
    const look = () => {
      const shown = [...document.querySelectorAll("li :is(h2, h3)")]
        .map(({ textContent }) => textContent)
        .filter((name) => name.includes("見本の店"));
      if (shown.length > 0) seen.add(shown.join());
      requestAnimationFrame(look);
    };
    look();
  });
const notedStores = (page: Page) =>
  page.evaluate(() => [
    ...(window as unknown as { seenStores: Set<string> }).seenStores,
  ]);

test("no store of the user before is shown while the next one's load", async ({
  page,
  browser,
}) => {
  const other = await newDevice(browser);
  const mine = newEmail();
  await saveStore(other, SECOND);
  await logIn(other, mine);
  await other.context().close();

  // The guest of this device logs in to the account, without a new document.
  await saveStore(page, FIRST);
  const link = await askForLink(page, mine);
  await page.getByRole("link", { name: "保存", exact: true }).click();
  await expect(names(page)).toHaveText(["見本の店 21"]);
  await page.getByRole("link", { name: "アカウント" }).click();
  await linkField(page).fill(link);
  await slowDown(page);
  await noteStores(page);
  await button(page, "ログイン").click();
  await expect(page).toHaveURL("/saves");
  await expect(names(page)).toHaveText(["見本の店 21", "見本の店 22"]);
  await expect
    .poll(() => notedStores(page))
    .toEqual(["見本の店 21,見本の店 22"]);

  await page.getByRole("link", { name: "アカウント" }).click();
  await button(page, "ログアウト").click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "ログアウト" })
    .click();
  await expect(title(page)).toHaveText("Sync your records");
  await noteStores(page);
  await page.getByRole("link", { name: "保存", exact: true }).click();
  await expect(title(page)).toHaveText("No saved places yet");
  expect(await notedStores(page)).toEqual([]);
});

test("a login in another tab waits for the record that is being sent", async ({
  page,
  context,
}) => {
  const email = newEmail();
  const link = await askForLink(page, email);
  await page.goto(FIRST);
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(SERVER_FUNCTIONS, async (route) => {
    await held;
    await route.continue();
  });
  await button(page, "保存する").click();

  const other = await context.newPage();
  const sent: string[] = [];
  const note = (request: Request) => {
    if (request.method() === "POST") sent.push(request.url());
  };
  other.on("request", note);
  await other.goto(link);
  await expect(other.getByRole("status").first()).toContainText("読み込み中");
  await other.waitForTimeout(1000);
  expect(sent).toEqual([]);
  release();
  await expect(other).toHaveURL("/saves");
  await expect(names(other)).toHaveText(["見本の店 21"]);
});

test("a screen from before the login tells that the device is logged in", async ({
  page,
  context,
}) => {
  const email = newEmail();
  await page.goto("/account");
  const other = await context.newPage();
  await logIn(other, email);
  await mailField(page).fill(email);
  await button(page, "ログイン用のリンクを送る").click();
  await expect(page.getByText("すでにログインしています")).toBeVisible();
  await expect(account(page)).toContainText(email);
});

test("a link without a connection can be tried again", async ({ page }) => {
  const link = await askForLink(page, newEmail());
  await page.route(SERVER_FUNCTIONS, (route) => route.abort());
  await page.goto(link);
  await expect(title(page)).toHaveText("Couldn’t log in");
  await page.unroute(SERVER_FUNCTIONS);
  await button(page, "再読み込み").click();
  await expect(page).toHaveURL("/saves");
});

for (const width of WIDTHS) {
  test(`the account fits a screen ${width}px wide`, async ({ page }) => {
    await page.setViewportSize({ width, height: HEIGHT });
    const check = async (state: string) =>
      expect(await layoutProblems(page), state).toEqual([]);
    const email = `a-rather-long-address-that-has-to-wrap-${newEmail()}`;
    await page.goto("/account");
    await expect(title(page)).toHaveText("Sync your records");
    await check("not logged in");
    const link = await askForLink(page, email);
    await check("sent");
    await linkField(page).fill("https://example.jp/");
    await button(page, "ログイン").click();
    await expect(page.getByRole("alert")).toBeVisible();
    await check("wrong link");
    await page.goto(link);
    await expect(page).toHaveURL("/saves");
    await page.goto("/account");
    await expect(account(page)).toBeVisible();
    await check("logged in");
    await button(page, "ログアウト").click();
    await check("logout");
  });
}

test("the privacy policy opens from the account screen without a login, and fits each width", async ({
  page,
}) => {
  await page.goto("/account");
  await page.getByRole("link", { name: "プライバシーポリシー" }).click();
  await expect(page).toHaveURL("/privacy");
  await expect(page).toHaveTitle("プライバシーポリシー | wynd");
  await expect(title(page)).toHaveCount(13);
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: HEIGHT });
    expect(await layoutProblems(page), `at ${width}`).toEqual([]);
  }
  // The lines around the link lie over the edges of what takes the tap.
  const form = page.getByRole("link", { name: "お問い合わせフォーム" });
  for (const y of [2, 42]) {
    await form.click({ trial: true, position: { x: 10, y }, timeout: 5000 });
  }

  await button(page, "戻る").click();
  await expect(page).toHaveURL("/account");

  const response = await page.goto("/privacy");
  expect(response?.status()).toBe(200);
  await page.getByRole("link", { name: "アカウントへ" }).click();
  await expect(page).toHaveURL("/account");
});
