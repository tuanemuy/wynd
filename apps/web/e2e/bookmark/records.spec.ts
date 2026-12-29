import {
  type BrowserContext,
  expect,
  type Page,
  type Route,
  test,
} from "@playwright/test";
import {
  CROWDED_TOWN,
  mapOf,
  SERVER_FUNCTIONS,
  standAt,
} from "../support/places";
import { enterAs, tokenOf, USER_COOKIE } from "../support/users";

// Each test is another guest, and saves stores of the crowded town, whose
// numbers of people no other test looks at.
const saved = (page: Page) =>
  page.getByRole("list", { name: "保存したお店" }).getByRole("article");
const press = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true }).click();

/** Another device of the same user. */
async function secondDevice(
  page: Page,
  newContext: () => Promise<BrowserContext>,
): Promise<Page> {
  const context = await newContext();
  await enterAs(context, (await tokenOf(page.context())) ?? "");
  return context.newPage();
}

/** Saves a store from its page as a new guest. */
async function saveNumber(page: Page, number: number): Promise<void> {
  await page.goto(`/stores/seed-crowded-${number}`);
  await press(page, "保存する");
  await expect(
    page.getByRole("button", { name: "保存済み（保存を解除）" }),
  ).toBeVisible();
  await expect(page.locator("[aria-busy=true]")).toHaveCount(0);
}

test("a visitor saves stores from the list and from a pin, and finds them in the saves", async ({
  page,
}) => {
  await standAt(page, CROWDED_TOWN);
  await page.goto("/?view=list");
  expect(await tokenOf(page.context())).toBeNull();
  await press(page, "見本の店 1を保存する");
  await press(page, "見本の店 2を保存する");
  await expect(
    page.getByRole("button", { name: "見本の店 2は保存済み" }),
  ).toHaveAttribute("aria-busy", "false");

  // Both records are of the same user, whom scripts can't read.
  const cookie = (await page.context().cookies()).find(
    ({ name }) => name === USER_COOKIE,
  );
  expect(cookie).toMatchObject({
    httpOnly: true,
    secure: true,
    sameSite: "Lax",
  });

  await press(page, "見本の店 1は保存済み");
  await expect(page.getByText("すでに保存済みです")).toBeVisible();
  await press(page, "保存を見る");
  await expect(saved(page)).toHaveCount(2);
  await expect(saved(page).first()).toContainText("見本の店 2");

  await page.goto("/?categories=bar");
  await mapOf(page).getByRole("button", { name: "見本の店 195" }).click();
  await press(page, "見本の店 195を保存する");
  await expect(
    page.getByRole("button", { name: "見本の店 195は保存済み" }),
  ).toHaveAttribute("aria-busy", "false");
  await page.goto("/saves");
  await expect(saved(page)).toHaveCount(3);
});

test("a check-in on the page of a store saves it, counts, and is in the history until it is deleted", async ({
  page,
}) => {
  await page.goto("/stores/seed-crowded-11");
  await press(page, "チェックイン");
  await expect(page.getByText("保存してチェックインしました")).toBeVisible();
  const people = page.getByRole("listitem").filter({ hasText: "行った人" });
  const before = (await people.textContent()) ?? "";
  await press(page, "チェックイン");
  await expect(page.getByText("2回目のチェックインです")).toBeVisible();
  await expect(
    page.getByText("2回チェックイン", { exact: true }),
  ).toBeVisible();
  await expect(people).toHaveText(before);

  await press(page, "履歴を見る");
  await expect(page).toHaveURL("/visits");
  const visits = page.getByRole("article");
  await expect(visits).toHaveCount(2);
  await visits.first().getByRole("button", { name: /削除/ }).click();
  // The visit is gone from the screen before the server knows.
  const deleted = page.waitForResponse(SERVER_FUNCTIONS);
  await press(page, "削除する");
  await expect(visits).toHaveCount(1);
  await deleted;
  await page.reload();
  await expect(visits).toHaveCount(1);

  await visits.getByRole("link").click();
  await expect(page).toHaveURL("/stores/seed-crowded-11");
  await expect(
    page.getByText("1回チェックイン", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "保存済み（保存を解除）" }),
  ).toBeVisible();
});

test("a memo is written, corrected, and taken away", async ({ page }) => {
  await saveNumber(page, 12);
  const row = page.getByRole("button", { name: /見本の店 12のメモ/ });
  await row.click();
  const field = page.getByRole("textbox", { name: "見本の店 12" });
  await field.fill("窓際で\n土曜に");
  await press(page, "保存する");
  await expect(
    page.getByText("改行を削除して、1行で入力してください。"),
  ).toBeVisible();
  await expect(field).toHaveValue("窓際で\n土曜に");
  await field.fill("窓際で土曜に");
  await field.press("Enter");
  await expect(row).toContainText("窓際で土曜に");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.goto("/saves");
  await expect(saved(page)).toContainText("窓際で土曜に");
  await press(page, "見本の店 12のメモを編集");
  await field.fill("捨てる文");
  await press(page, "閉じる");
  await expect(saved(page)).toContainText("窓際で土曜に");
  await press(page, "見本の店 12のメモを編集");
  await press(page, "メモを消す");
  await expect(page.getByText("メモを消しました")).toBeVisible();
  await expect(saved(page)).not.toContainText("窓際で土曜に");
});

test("a save goes away, after a question when a visit goes with it", async ({
  page,
}) => {
  await saveNumber(page, 13);
  await page.goto("/saves");
  await press(page, "見本の店 13にチェックイン");
  await expect(page.getByText("1回目のチェックインです")).toBeVisible();
  await press(page, "見本の店 13の保存を解除");
  await expect(page.getByRole("alertdialog")).toContainText(
    "「見本の店 13」のチェックイン1件も削除されます。",
  );
  await press(page, "キャンセル");
  await expect(saved(page)).toHaveCount(1);
  await press(page, "見本の店 13の保存を解除");
  await press(page, "保存を解除");
  await expect(page.getByText("No saved places yet")).toBeVisible();
  await expect(page.getByText("保存を解除しました")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Places", exact: true }),
  ).toBeFocused();

  await page.goto("/visits");
  await expect(page.getByText("No check-ins yet")).toBeVisible();
});

test("a change is seen at once, and taken back when it does not arrive", async ({
  page,
}) => {
  await saveNumber(page, 14);
  await page.goto("/saves");
  const held: Route[] = [];
  await page.route(SERVER_FUNCTIONS, (route) => {
    held.push(route);
  });
  await press(page, "見本の店 14にチェックイン");
  await expect(saved(page)).toContainText("1回チェックイン");
  await press(page, "見本の店 14にチェックイン");
  await expect.poll(() => held.length).toBe(1);
  await held[0]?.abort();
  await expect(page.getByText("チェックインできませんでした")).toBeVisible();
  await expect(saved(page)).not.toContainText("1回チェックイン");
  expect(held).toHaveLength(1);

  await page.unroute(SERVER_FUNCTIONS);
  await press(page, "再試行");
  await expect(page.getByText("1回目のチェックインです")).toBeVisible();
  await expect(saved(page)).toContainText("1回チェックイン");
});

test("a change to what another device took away says so, and shows what is there", async ({
  page,
  browser,
}) => {
  await saveNumber(page, 15);
  await press(page, "チェックイン");
  await expect(page.getByText("1回目のチェックインです")).toBeVisible();
  const other = await secondDevice(page, () => browser.newContext());
  await other.goto("/visits");
  await expect(other.getByRole("article")).toHaveCount(1);

  await press(page, "保存済み（保存を解除）");
  await press(page, "保存を解除");
  await expect(page.getByText("保存を解除しました")).toBeVisible();

  await other.getByRole("button", { name: /削除/ }).click();
  await press(other, "削除する");
  await expect(
    other.getByText("この記録はすでに削除されています"),
  ).toBeVisible();
  await expect(other.getByText("No check-ins yet")).toBeVisible();
  await other.context().close();
});

test("two devices that save the same store have one save", async ({
  page,
  browser,
}) => {
  await saveNumber(page, 16);
  const other = await secondDevice(page, () => browser.newContext());
  await Promise.all([
    page.goto("/stores/seed-crowded-17"),
    other.goto("/stores/seed-crowded-17"),
  ]);
  await press(page, "保存する");
  const people = (shown: Page) =>
    shown.getByRole("listitem").filter({ hasText: "保存した人" });
  const saved = (await people(page).textContent()) ?? "";
  await press(other, "保存する");
  await expect(other.getByText("すでに保存済みです")).toBeVisible();
  await expect(people(other)).toHaveText(saved);
  await other.context().close();
});
