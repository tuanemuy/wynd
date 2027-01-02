import { expect, type Page, test } from "@playwright/test";
import {
  HEIGHT,
  layoutProblems,
  SERVER_FUNCTIONS,
  standAt,
  TOWN,
  WIDTHS,
} from "../support/places";
import { enterAs, type SampleUser } from "../support/users";

const names = (page: Page) =>
  page.getByRole("list", { name: "保存したお店" }).getByRole("heading");
const map = (page: Page) =>
  page.getByRole("region", { name: "保存したお店の地図" });

test("the saves are shown newest first, on a map and by category, and the URL keeps it", async ({
  page,
}) => {
  await enterAs(page.context(), "sample-ended");
  await page.goto("/saves");
  await expect(names(page)).toHaveText([
    "菓子室 つぐみ",
    "atelier.example.jp",
    "確認待ちの店",
    "洋菓子 こだま",
    "六角レコード",
    /^鴨川のほとり/,
  ]);

  // The store without an address has no pin. The far one makes a group.
  await page.getByRole("button", { name: "地図で見る" }).click();
  await expect(page).toHaveURL("/saves?view=map");
  await expect(
    map(page).getByRole("button", { name: "菓子室 つぐみ" }),
  ).toHaveAttribute("aria-pressed", "true");
  await map(page).getByRole("button", { name: "六角レコード" }).click();
  await expect(page.getByRole("article")).toContainText("六角レコード");

  await page.getByRole("button", { name: "カテゴリー" }).click();
  await page.getByRole("checkbox", { name: "買い物" }).check();
  await page.getByRole("button", { name: "1件を表示" }).click();
  // A filter leaves the numbers of the pins as they are.
  await expect(
    map(page).getByRole("button", { name: "六角レコード" }),
  ).toHaveText("05六角レコード");
  await page.getByRole("button", { name: "一覧で見る" }).click();
  await expect(names(page)).toHaveText(["六角レコード"]);
  await expect(page).toHaveURL("/saves?categories=shopping");

  await names(page).getByRole("link").click();
  await expect(page).toHaveURL("/stores/seed-plain-records");
  await page.getByRole("button", { name: "戻る" }).click();
  await expect(names(page)).toHaveText(["六角レコード"]);
  await page.getByRole("button", { name: "買い物を外す" }).click();
  await expect(names(page)).toHaveCount(6);
});

for (const width of [375, 390]) {
  test(`the map of the saves opens with the whole pin of the selected store, ${width}px wide`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: HEIGHT });
    await enterAs(page.context(), "sample-regular");
    await page.goto("/saves?view=map");
    const pin = map(page).getByRole("button", { name: "喫茶 水音" });
    await expect(pin).toHaveAttribute("aria-pressed", "true");
    await page.waitForTimeout(1000);
    const [around, shown] = [
      await map(page).boundingBox(),
      await pin.boundingBox(),
    ];
    if (!around || !shown) throw new Error("No pin");
    expect(shown.x - around.x).toBeGreaterThan(8);
    expect(around.x + around.width - shown.x - shown.width).toBeGreaterThan(8);
  });
}

test("the map of the saves goes back to the location each time it is asked to", async ({
  page,
}) => {
  await enterAs(page.context(), "sample-ended");
  await standAt(page, TOWN);
  await page.goto("/saves?view=map");
  /** How far the location is from the middle of the map, in pixels. */
  const distance = async () => {
    const [shown, dot] = await Promise.all([
      map(page).boundingBox(),
      map(page).getByRole("img", { name: "現在地" }).boundingBox(),
    ]);
    if (!shown || !dot) return Number.POSITIVE_INFINITY;
    return Math.hypot(
      dot.x + dot.width / 2 - shown.x - shown.width / 2,
      dot.y + dot.height / 2 - shown.y - shown.height / 2,
    );
  };
  const locate = page.getByRole("button", { name: "現在地に戻る" });
  await locate.click();
  await expect.poll(distance).toBeLessThan(3);
  // From a corner, where there is no pin.
  const box = await map(page).boundingBox();
  if (!box) throw new Error("There is no map");
  const [x, y] = [box.x + 30, box.y + 30];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 80, y + 40, { steps: 6 });
  await page.mouse.up();
  await expect.poll(distance).toBeGreaterThan(50);
  await locate.click();
  await expect.poll(distance).toBeLessThan(3);
});

for (const [path, message] of [
  ["/saves", "Couldn’t load places"],
  ["/visits", "Couldn’t load check-ins"],
] as const) {
  test(`${path} can be loaded again after a failure`, async ({ page }) => {
    await enterAs(page.context(), "sample-regular");
    await page.goto("/stores/seed-mizune");
    await expect(page.getByText("窓際の席で、季節のケーキを。")).toBeVisible();
    await page.route(SERVER_FUNCTIONS, (route) => route.abort());
    await page.getByRole("link", { name: "保存", exact: true }).click();
    if (path === "/visits") {
      await page.getByRole("link", { name: "チェックイン履歴" }).click();
    }
    await expect(page.getByText(message)).toBeVisible();
    await page.unroute(SERVER_FUNCTIONS);
    await page.getByRole("button", { name: "再読み込み" }).click();
    await expect(page.getByRole("article").first()).toContainText("喫茶 水音");
  });
}

const SCREENS: readonly [string, SampleUser | null, string][] = [
  ["/saves", "sample-regular", "喫茶 水音"],
  ["/saves", "sample-ended", "公開が終わった"],
  ["/saves?view=map", "sample-regular", "喫茶 水音"],
  [
    "/saves?categories=bar,beauty,cafe,experience,food,other",
    "sample-ended",
    "公開が終わった",
  ],
  ["/saves?view=map&categories=stay", "sample-regular", "No matching places"],
  ["/saves", null, "No saved places yet"],
  ["/visits", "sample-regular", "November"],
  ["/visits", null, "No check-ins yet"],
  ["/saves", "sample-plain", "1回チェックイン"],
  ["/saves?view=map", "sample-plain", "3回チェックイン"],
  ["/saves", "sample-mixed", "1回チェックイン"],
  ["/visits", "sample-mixed", "November"],
  ["/stores/seed-mizune", "sample-regular", "3回チェックイン"],
  ["/stores/seed-long-name", "sample-ended", "1回チェックイン"],
];
for (const [path, user, text] of SCREENS) {
  test(`${path} of ${user} fits every width`, async ({ page }) => {
    if (user) await enterAs(page.context(), user);
    await page.goto(path);
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: HEIGHT });
      await expect(page.getByText(text).first()).toBeVisible();
      // The pins are elsewhere for the frame before the map is fitted.
      await expect
        .poll(() => layoutProblems(page), { message: `${width}` })
        .toEqual([]);
    }
  });
}

test("the dialogs fit every width", async ({ page }) => {
  await enterAs(page.context(), "sample-regular");
  await page.goto("/saves");
  for (const name of ["喫茶 水音のメモを編集", "喫茶 水音の保存を解除"]) {
    await page.getByRole("button", { name }).click();
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: HEIGHT });
      expect(await layoutProblems(page), `${width}`).toEqual([]);
    }
    await page.keyboard.press("Escape");
    await expect(page.locator("dialog[open]")).toHaveCount(0);
    await expect(page.getByRole("button", { name })).toBeFocused();
  }
});
