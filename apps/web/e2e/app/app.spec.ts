import { expect, test } from "@playwright/test";

const APP_NAME = "wynd";

test("the home page shows the frame of the app without errors", async ({
  page,
}) => {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text());
  });

  const response = await page.goto("/", { waitUntil: "networkidle" });

  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle(APP_NAME);
  await expect(page.locator("html")).toHaveAttribute("lang", "ja");
  await expect(
    page.getByRole("heading", { level: 1, name: APP_NAME }),
  ).toBeVisible();
  expect(problems).toEqual([]);
});

test("the fonts of the design come from the app itself", async ({
  page,
  baseURL,
}) => {
  const urls: string[] = [];
  page.on("request", (request) => {
    if (request.resourceType() === "font") urls.push(request.url());
  });
  await page.goto("/", { waitUntil: "networkidle" });

  const loaded = await page.evaluate(async () =>
    [...(await document.fonts.ready)]
      .filter((face) => face.status === "loaded")
      .map((face) => face.family.replaceAll('"', "")),
  );
  expect(new Set(loaded)).toEqual(
    new Set(["Manrope Variable", "Noto Sans JP Variable"]),
  );
  expect(urls.length).toBeGreaterThan(0);
  expect(urls.every((url) => new URL(url).origin === baseURL)).toBe(true);
});

test("an unknown URL answers 404 and leads back home in the running app", async ({
  page,
}) => {
  const response = await page.goto("/no-such-page", {
    waitUntil: "networkidle",
  });
  expect(response?.status()).toBe(404);
  await expect(
    page.getByRole("heading", { name: "ページが見つかりません" }),
  ).toBeVisible();

  await page.evaluate(() => {
    document.documentElement.dataset.sameDocument = "true";
  });
  await page.getByRole("link", { name: "トップへ戻る" }).click();

  await expect(page).toHaveURL("/");
  await expect(
    page.getByRole("heading", { level: 1, name: APP_NAME }),
  ).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute(
    "data-same-document",
    "true",
  );
});

test("a failure while a page loads shows a message instead of its details", async ({
  page,
}) => {
  await page.goto("/no-such-page", { waitUntil: "networkidle" });
  await page.route("**/_serverFn/**", (route) =>
    route.fulfill({ status: 500, body: "secret detail" }),
  );
  await page.getByRole("link", { name: "トップへ戻る" }).click();

  await expect(
    page.getByRole("heading", { name: "表示できませんでした" }),
  ).toBeVisible();
  await expect(page.getByRole("alert")).toHaveText("エラーが発生しました");
});

for (const width of [375, 390, 768, 1280]) {
  test(`the pages fit a ${width}px wide screen`, async ({ page }) => {
    await page.setViewportSize({ width, height: 851 });
    for (const path of ["/", "/no-such-page"]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeInViewport({
        ratio: 1,
      });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    }
  });
}

test("a server function rejects a request from another site", async ({
  page,
  request,
}) => {
  const called = page.waitForRequest("**/_serverFn/**");
  await page.goto("/no-such-page", { waitUntil: "networkidle" });
  await page.getByRole("link", { name: "トップへ戻る" }).click();
  const url = (await called).url();

  const sameSite = { "Sec-Fetch-Site": "same-origin" };
  const crossSite = { "Sec-Fetch-Site": "cross-site" };
  expect((await request.get(url, { headers: sameSite })).status()).toBe(200);
  expect((await request.get(url, { headers: crossSite })).status()).toBe(403);
});
