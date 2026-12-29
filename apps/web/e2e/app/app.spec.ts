import { expect, test } from "@playwright/test";
import { SERVER_FUNCTIONS, standAt, TOWN } from "../support/places";

const APP_NAME = "wynd";
const HOME_HEADING = "周辺のお店";

test("the home page shows the frame of the app without errors", async ({
  page,
}) => {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text());
  });

  await standAt(page, TOWN);
  const response = await page.goto("/", { waitUntil: "networkidle" });

  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle(APP_NAME);
  await expect(page.locator("html")).toHaveAttribute("lang", "ja");
  await expect(
    page.getByRole("heading", { level: 1, name: HOME_HEADING }),
  ).toBeAttached();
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
  await standAt(page, TOWN);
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
    page.getByRole("heading", { level: 1, name: HOME_HEADING }),
  ).toBeAttached();
  await expect(page.locator("html")).toHaveAttribute(
    "data-same-document",
    "true",
  );
});

test("a failure while a page loads does not show its details", async ({
  page,
}) => {
  await standAt(page, TOWN);
  await page.route(SERVER_FUNCTIONS, (route) =>
    route.fulfill({ status: 500, body: "secret detail" }),
  );
  await page.goto("/");

  await expect(page.getByRole("alert")).toContainText("Couldn’t load places");
  await expect(page.getByText("secret detail")).toHaveCount(0);
});

for (const width of [375, 390, 768, 1280]) {
  test(`the error page fits a ${width}px wide screen`, async ({ page }) => {
    await page.setViewportSize({ width, height: 851 });
    await page.goto("/no-such-page");
    await expect(page.getByRole("heading", { level: 1 })).toBeInViewport({
      ratio: 1,
    });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  });
}

test("a server function rejects a request from another site", async ({
  page,
  request,
}) => {
  await standAt(page, TOWN);
  const called = page.waitForRequest(SERVER_FUNCTIONS);
  await page.goto("/");
  const url = (await called).url();

  const sameSite = { "Sec-Fetch-Site": "same-origin" };
  const crossSite = { "Sec-Fetch-Site": "cross-site" };
  expect((await request.get(url, { headers: sameSite })).status()).toBe(200);
  expect((await request.get(url, { headers: crossSite })).status()).toBe(403);
});

test("a tap during a view transition reaches the page", async ({ page }) => {
  await page.goto("/saves");
  const button = page.getByRole("button", { name: "URLで保存" });
  await expect(button).toBeVisible();
  await page.addStyleTag({
    content:
      "::view-transition-group(*), ::view-transition-old(*), ::view-transition-new(*) { animation-duration: 3s !important }",
  });
  const reached = await page.evaluate(async () => {
    const transition = document.startViewTransition(() => {});
    await transition.ready;
    const target = document.querySelector("nav button");
    const { x, y, width, height } =
      target?.getBoundingClientRect() ?? new DOMRect();
    const hit = document.elementFromPoint(x + width / 2, y + height / 2);
    transition.skipTransition();
    return target?.contains(hit);
  });
  expect(reached).toBe(true);
});
