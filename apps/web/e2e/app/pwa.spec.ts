import { expect, test } from "@playwright/test";
import { standAt, TOWN } from "../support/places";

test("the manifest names icons that are there and the way to share", async ({
  page,
  request,
}) => {
  await standAt(page, TOWN);
  await page.goto("/");
  const href = await page.locator('link[rel="manifest"]').getAttribute("href");
  const response = await request.get(href ?? "");
  expect(response.headers()["content-type"]).toContain("manifest+json");
  const manifest = await response.json();
  expect(manifest).toMatchObject({ name: "wynd", display: "standalone" });

  for (const { src, sizes } of manifest.icons) {
    const size = await page.evaluate(async (url) => {
      const image = new Image();
      image.src = url;
      await image.decode();
      return `${image.naturalWidth}x${image.naturalHeight}`;
    }, src);
    expect(size, src).toBe(sizes);
  }

  const { action, method, params } = manifest.share_target;
  expect(method).toBe("GET");
  const shared = new URLSearchParams({
    [params.text]: "見て https://instagram.com/shared.example?igsh=a",
  });
  await page.goto(`${action}?${shared}`);
  await expect(
    page.getByRole("textbox", { name: "お店のSNS・サイトのURL" }),
  ).toHaveValue("https://instagram.com/shared.example?igsh=a");

  // React drops a click while it commits a view transition, as it does for the
  // stores that arrive.
  await expect(page.getByRole("button", { name: "喫茶 水音" })).toBeAttached();
  // Closing it leaves the nearby screen, without the shared URL.
  await page.getByRole("button", { name: "閉じる" }).click();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await expect(page).not.toHaveURL(/add=/);
});

test.describe("with the service worker", () => {
  test.use({ serviceWorkers: "allow" });

  test("a page that can't be reached says so, and nothing is kept", async ({
    page,
    context,
  }) => {
    await standAt(page, TOWN);
    await page.goto("/");
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
      if (navigator.serviceWorker.controller) return;
      await new Promise((resolve) =>
        navigator.serviceWorker.addEventListener("controllerchange", resolve),
      );
    });
    await context.setOffline(true);
    await page.goto("/saves");
    await expect(
      page.getByRole("heading", { name: "通信できません" }),
    ).toBeVisible();
    await context.setOffline(false);
    await page.getByRole("link", { name: "再読み込み" }).click();
    await expect(
      page.getByRole("heading", { name: "Places", exact: true }),
    ).toBeVisible();
    expect(await page.evaluate(() => caches.keys())).toEqual([]);
  });
});
