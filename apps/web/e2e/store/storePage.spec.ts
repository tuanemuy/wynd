import { expect, test } from "@playwright/test";
import {
  HEIGHT,
  layoutProblems,
  mapOf,
  SERVER_FUNCTIONS,
  standAt,
  TOWN,
  WIDTHS,
} from "../support/places";

test("a store opened from a link shows its details to anyone", async ({
  page,
  baseURL,
}) => {
  const response = await page.goto("/stores/seed-mizune");
  expect(response?.status()).toBe(200);

  await expect(page).toHaveTitle("喫茶 水音 | wynd");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    `${baseURL}/stores/seed-mizune`,
  );
  const store = page.getByRole("article");
  await expect(store.getByRole("heading", { level: 1 })).toHaveText(
    "喫茶 水音",
  );
  for (const text of [
    "公式確認済み",
    "カフェ・スイーツ",
    "高瀬川沿いの小さな喫茶店です。",
    "128人",
    "46人",
  ]) {
    await expect(store).toContainText(text);
  }
});

test("the links open the accounts, the site and the search of Google Maps", async ({
  page,
}) => {
  await page.goto("/stores/seed-records");
  const links = page.getByRole("list", { name: "リンク" }).getByRole("link");
  const hrefs = await links.evaluateAll((found) =>
    found.map((link) => link.getAttribute("href")),
  );
  expect(hrefs).toEqual([
    "https://instagram.com/records.example",
    "https://threads.net/@records.example",
    "https://facebook.com/records.example",
    "https://x.com/records_example",
    "https://tiktok.com/@records.example",
    "https://youtube.com/@records.example",
    "https://records.example",
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent("六角レコード 京都府京都市中京区六角通3-4")}`,
  ]);

  await page
    .context()
    .route("https://instagram.com/**", (route) =>
      route.fulfill({ body: "Instagram" }),
    );
  const opened = page.context().waitForEvent("page");
  await links.first().click();
  await expect((await opened).getByText("Instagram")).toBeVisible();
  await expect(page).toHaveURL("/stores/seed-records");
});

test("a store shows its number of people from the first one on", async ({
  page,
}) => {
  await page.goto("/stores/seed-takase");
  await expect(page.getByRole("article")).toContainText("1人");
  await expect(page.getByText("行った人")).toHaveCount(0);
  await expect(page.getByText("公式確認済み")).toHaveCount(0);

  await page.goto("/stores/seed-plain-letters");
  await expect(page.getByRole("article")).not.toContainText("人");
});

test("a closed store says that it is closed", async ({ page }) => {
  const response = await page.goto("/stores/seed-closed");
  expect(response?.status()).toBe(200);
  await expect(page.getByText("閉店", { exact: true })).toBeVisible();
  await expect(page.getByText("このお店は閉店しました。")).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Googleマップで開く/ }),
  ).toBeVisible();
});

for (const storeId of ["seed-withdrawn", "seed-draft", "no-such-store"]) {
  test(`${storeId} can't be seen, and leads to the nearby stores`, async ({
    page,
  }) => {
    await standAt(page, TOWN);
    const response = await page.goto(`/stores/${storeId}`);
    expect(response?.status()).toBe(404);
    const html = (await response?.text()) ?? "";
    expect(html).not.toContain("掲載をやめた店");
    expect(html).not.toContain("確認待ちの店");
    await expect(
      page.getByText("掲載が終了したか、リンクが無効です。"),
    ).toBeVisible();
    await expect(page.locator("canvas")).toBeVisible();

    await page.getByRole("link", { name: "周辺のお店を探す" }).click();
    await expect(
      mapOf(page).getByRole("button", { name: "喫茶 水音" }),
    ).toBeVisible();
  });
}

test("a merged store leads on to the store it was merged into", async ({
  page,
}) => {
  await standAt(page, TOWN);
  await page.goto("/?view=list");
  await expect(page.getByRole("article")).toHaveCount(5);
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(SERVER_FUNCTIONS, async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("/stores/seed-merged");
  await expect(page.getByText("統合先のお店を開いています…")).toBeVisible();
  release();

  await expect(page).toHaveURL("/stores/seed-mizune");
  await expect(
    page.getByRole("heading", { level: 1, name: "喫茶 水音" }),
  ).toBeVisible();
  // Not back to the merged one, which would lead here again.
  await page.goBack();
  await expect(page.getByRole("article")).toHaveCount(5);
});

test("the loading shows, and a failure can be tried again", async ({
  page,
}) => {
  await standAt(page, TOWN);
  await page.goto("/?view=list");
  await expect(page.getByRole("article")).toHaveCount(5);
  await page.waitForLoadState("networkidle");
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(SERVER_FUNCTIONS, async (route) => {
    await held;
    await route.abort();
  });
  await page.getByRole("link", { name: "喫茶 水音" }).click();
  await expect(page.getByText("読み込み中")).toBeAttached();
  release();
  await expect(page.getByRole("alert")).toContainText("Couldn’t load places");

  await page.unroute(SERVER_FUNCTIONS);
  await page.getByRole("button", { name: "再読み込み" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "喫茶 水音" }),
  ).toBeVisible();
});

test("a store chosen without a connection fails on its page, and opens once it is back", async ({
  page,
}) => {
  await standAt(page, TOWN);
  await page.goto("/?view=list", { waitUntil: "networkidle" });
  await page.context().setOffline(true);

  // Twice, because a failed part is not asked for in the same way again.
  for (const name of ["喫茶 水音", "紙と活字"]) {
    await page.getByRole("link", { name }).click();
    await expect(page.getByRole("alert")).toContainText("Couldn’t load places");
    await page.getByRole("button", { name: "再読み込み" }).click();
    await expect(page.getByRole("alert")).toContainText("Couldn’t load places");
    await page.getByRole("button", { name: "戻る" }).click();
    await expect(page.getByRole("alert")).toContainText("Couldn’t load places");
    await page.context().setOffline(false);
    // A pointer over the list that comes back would load a store ahead.
    await page.getByRole("button", { name: "再読み込み" }).press("Enter");
    await expect(page.getByRole("article")).toHaveCount(5);
    await page.waitForLoadState("networkidle");
    await page.context().setOffline(true);
  }

  await page.getByRole("link", { name: "喫茶 水音" }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await page.context().setOffline(false);
  await page.getByRole("button", { name: "再読み込み" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "喫茶 水音" }),
  ).toBeVisible();
});

test("the link is copied to send, and leaving sends nothing", async ({
  page,
  baseURL,
}) => {
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/stores/seed-mizune", { waitUntil: "networkidle" });
  const share = page.getByRole("button", { name: "お店を共有" });
  const sheet = page.getByRole("dialog", { name: "お店を共有" });

  await share.click();
  await expect(sheet).toContainText("掲載中");
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(share).toBeFocused();
  await expect(page.getByText("リンクをコピーしました")).toHaveCount(0);

  await share.click();
  await page.mouse.click(5, 5);
  await expect(sheet).toBeHidden();

  await share.click();
  await sheet.getByRole("button", { name: "リンクをコピー" }).click();
  await expect(sheet).toBeHidden();
  await expect(page.getByText("リンクをコピーしました")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    `${baseURL}/stores/seed-mizune`,
  );
  await page.getByRole("button", { name: "閉じる" }).press("Enter");
  await expect(page.getByText("リンクをコピーしました")).toHaveCount(0);
  // The title takes the focus of the button, and shows nothing of it.
  const title = page.getByRole("heading", { level: 1 });
  await expect(title).toBeFocused();
  await expect(title).toHaveCSS("outline-style", "none");
});

test("the share menu of the device gets the link", async ({
  page,
  baseURL,
}) => {
  await page.addInitScript(() => {
    navigator.share = async (data) => {
      document.documentElement.dataset.shared = data?.url ?? "";
    };
  });
  await page.goto("/stores/seed-mizune", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "お店を共有" }).click();
  await page.getByRole("button", { name: "共有メニューを開く" }).click();
  await expect(page.locator("html")).toHaveAttribute(
    "data-shared",
    `${baseURL}/stores/seed-mizune`,
  );
  await expect(page.getByRole("dialog")).toBeHidden();
});

test("a store opened from outside leads back to the nearby stores", async ({
  page,
}) => {
  await standAt(page, TOWN);
  await page.goto("/stores/seed-mizune");
  await page.getByRole("link", { name: "周辺へ" }).click();
  await expect(mapOf(page).getByRole("button")).toHaveCount(5);
});

for (const width of WIDTHS) {
  test(`the page of a store fits a ${width}px wide screen`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: HEIGHT });
    for (const id of [
      "records",
      "long-name",
      "closed",
      "plain-mizune",
      "no-such-store",
    ]) {
      await page.goto(`/stores/seed-${id}`, { waitUntil: "networkidle" });
      expect(await layoutProblems(page), id).toEqual([]);
    }
    await page.goto("/stores/seed-long-name", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "お店を共有" }).click();
    await expect(page.getByRole("dialog")).toBeInViewport({ ratio: 1 });
  });
}

test("the images are served for good, and unknown ones are not found", async ({
  request,
}) => {
  const photo = await request.get("/images/seed-mizune");
  expect(photo.status()).toBe(200);
  expect(photo.headers()).toMatchObject({
    "content-type": "image/jpeg",
    "cache-control": "public, max-age=31536000, immutable",
    "x-content-type-options": "nosniff",
  });
  expect((await photo.body()).length).toBeGreaterThan(1000);
  const icon = await request.get("/images/seed-icon");
  expect(icon.headers()["content-type"]).toBe("image/png");

  for (const key of ["no-such-image", "a".repeat(1025), "..%2Fsecret"]) {
    expect((await request.get(`/images/${key}`)).status()).toBe(404);
  }
});

test("a link to a store carries a preview image of the store", async ({
  page,
  request,
  baseURL,
}) => {
  await page.goto("/stores/seed-mizune");
  const meta = (name: string) =>
    page
      .locator(`meta[property="${name}"], meta[name="${name}"]`)
      .getAttribute("content");
  expect(await meta("og:image:width")).toBe("1200");
  expect(await meta("og:image:height")).toBe("630");
  expect(await meta("twitter:card")).toBe("summary_large_image");
  const url = (await meta("og:image")) ?? "";
  expect(url).toContain(`${baseURL}/og/seed-mizune/`);
  expect(await meta("twitter:image")).toBe(url);

  const image = await request.get(url);
  expect(image.status()).toBe(200);
  expect(image.headers()).toMatchObject({
    "content-type": "image/png",
    "cache-control": "public, max-age=31536000, immutable",
  });
  const body = await image.body();
  expect([body.readUInt32BE(16), body.readUInt32BE(20)]).toEqual([1200, 630]);

  const merged = await request.get("/og/seed-merged/old");
  expect(await merged.body()).toEqual(body);
  expect(merged.headers()["cache-control"]).toBe("public, max-age=300");
  expect((await request.get("/og/seed-withdrawn/old")).status()).toBe(404);
});
