import { expect, type Locator, type Page, test } from "@playwright/test";
import {
  CROWDED_TOWN,
  dragMap,
  HEIGHT,
  layoutProblems,
  mapOf,
  NOWHERE,
  SERVER_FUNCTIONS,
  standAt,
  TOWN,
  WIDTHS,
} from "../support/places";

const pins = (page: Page) => mapOf(page).getByRole("button");
const pin = (page: Page, name: string) =>
  mapOf(page).getByRole("button", { name, exact: true });
const rangeOf = (page: Page) => new URL(page.url()).searchParams.get("range");
const TILES = "**/map/tiles.pmtiles";
const here = (page: Page) => page.getByRole("button", { name: "ここを中心に" });

const chooseStation = async (page: Page) => {
  await page.getByRole("button", { name: /地名・駅名・店名で検索/ }).click();
  await page.getByRole("textbox").fill("うめだ");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /梅田駅/ })
    .click();
  await expect(page.getByRole("textbox")).toHaveCount(0);
  await expect(page.getByText("梅田駅", { exact: true })).toBeVisible();
};

/** How much of the screen has the color of the rivers. */
const riverPixels = async (page: Page) => {
  const image = (await page.screenshot()).toString("base64");
  return page.evaluate(async (data) => {
    const response = await fetch(`data:image/png;base64,${data}`);
    const bitmap = await createImageBitmap(await response.blob());
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("No canvas");
    context.drawImage(bitmap, 0, 0);
    const pixels = context.getImageData(0, 0, bitmap.width, bitmap.height).data;
    let count = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      const [r = 0, g = 0, b = 0] = pixels.subarray(i, i + 3);
      const isRiver =
        Math.abs(r - 0xbe) + Math.abs(g - 0xcb) + Math.abs(b - 0xcc) < 6;
      if (isRiver) count++;
    }
    return count;
  }, image);
};

test("opening the app shows the stores around the location on a map", async ({
  page,
}) => {
  await standAt(page, TOWN);
  await page.goto("/");
  await expect(pins(page)).toHaveText(["01", "02", "03", "04", "05"]);
  await expect(page.getByRole("img", { name: "現在地" })).toBeVisible();
  await expect(page.getByText("現在地の周辺")).toBeVisible();
  // The streets come from the archive, and so does their source.
  await expect(page.getByText("架空の見本の地図")).toBeVisible();
  await expect.poll(() => riverPixels(page)).toBeGreaterThan(1000);
});

test("a pin shows its store until another one or the map is tapped", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: HEIGHT });
  await standAt(page, TOWN);
  await page.goto("/");
  await pin(page, "喫茶 水音").click();
  await expect(pin(page, "喫茶 水音")).toHaveAttribute("aria-pressed", "true");
  const card = page.getByRole("article");
  await expect(card).toContainText("喫茶 水音");
  await expect(card).toContainText("カフェ・スイーツ");

  await pin(page, "紙と活字").click();
  await expect(card).toHaveCount(1);
  await expect(card).toContainText("紙と活字");
  // Not as if the person had moved the map.
  await expect(here(page)).toHaveCount(0);

  await page.mouse.click(30, 200);
  await expect(card).toHaveCount(0);
});

test("a selected pin comes out from under the card", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 600 });
  await standAt(page, TOWN);
  await page.goto("/");
  await expect(pins(page)).toHaveCount(5);
  await pin(page, "立ち飲み たかせ").click();
  const store = pin(page, "立ち飲み たかせ");
  const view = page.getByRole("group", { name: "表示" });
  await expect
    .poll(async () => {
      const [a, b] = [await store.boundingBox(), await view.boundingBox()];
      return a && b ? a.y + a.height < b.y : false;
    })
    .toBe(true);
  // It was the app that moved the map. The pan has to end first.
  await page.waitForTimeout(1000);
  await expect(here(page)).toHaveCount(0);
});

test("what is below the map keeps its distance to the navigation", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: HEIGHT });
  await standAt(page, TOWN);
  const aboveNav = async (part: Locator) => {
    const nav = page.getByRole("navigation").getByRole("list");
    const [a, b] = [await part.boundingBox(), await nav.boundingBox()];
    return a && b ? Math.round(b.y - a.y - a.height) : null;
  };
  await page.goto("/");
  await expect(pins(page)).toHaveCount(5);
  const view = page.getByRole("group", { name: "表示" });
  await expect.poll(() => aboveNav(view)).toBe(50);
  // One with a photo in full width, and a lower one.
  for (const name of ["喫茶 水音", "紙と活字"]) {
    await pin(page, name).click();
    await expect(page.getByRole("article")).toContainText(name);
    expect(await aboveNav(page.getByRole("article"))).toBe(32);
  }
  await page.goto("/?categories=stay");
  const none = page.getByRole("status").filter({ hasText: "No matching" });
  await expect.poll(() => aboveNav(none)).toBe(32);
});

test("a pin chosen with the keyboard keeps the focus", async ({ page }) => {
  await standAt(page, TOWN);
  await page.goto("/");
  await expect(pins(page)).toHaveCount(5);
  for (const name of ["喫茶 水音", "紙と活字"]) {
    await pin(page, name).focus();
    await page.keyboard.press("Enter");
    await expect(pin(page, name)).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("article")).toContainText(name);
    await expect(pin(page, name)).toBeFocused();
  }
  await expect(pins(page)).toHaveCount(5);
});

test("moving the map changes the range only on request", async ({ page }) => {
  await standAt(page, TOWN);
  await page.goto("/");
  await expect(pins(page)).toHaveCount(5);
  await expect(here(page)).toHaveCount(0);
  const opened = rangeOf(page);
  const requests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/_serverFn/")) requests.push(request.url());
  });

  await dragMap(page);
  await expect(here(page)).toBeVisible();
  expect(rangeOf(page)).toBe(opened);
  expect(requests).toEqual([]);
  const before = await pin(page, "喫茶 水音").boundingBox();

  await here(page).click();
  await expect(here(page)).toHaveCount(0);
  await expect.poll(() => rangeOf(page)).not.toBe(opened);
  await expect(page.getByText("選んだ範囲")).toBeVisible();
  await expect(pins(page)).toHaveCount(5);
  // What was visible is the range, so the map stays where it is.
  const after = await pin(page, "喫茶 水音").boundingBox();
  expect(Math.abs((after?.x ?? 0) - (before?.x ?? 0))).toBeLessThan(3);
  expect(Math.abs((after?.y ?? 0) - (before?.y ?? 0))).toBeLessThan(3);

  // The distances are from the new center.
  await page.getByRole("button", { name: "一覧" }).click();
  await expect(page.getByRole("article")).toHaveCount(5);
  await expect(page.getByText("280 m")).toHaveCount(0);
});

/** Where every pin is, and how far the map reaches. */
const viewOf = async (page: Page) => {
  const boxes = await pins(page).evaluateAll((all) =>
    all.map((one) => {
      const { x, bottom, width } = one.getBoundingClientRect();
      return [one.getAttribute("aria-label"), x + width / 2, bottom] as const;
    }),
  );
  return {
    range: rangeOf(page),
    scale: await page.locator("p", { hasText: "縮尺" }).textContent(),
    boxes,
  };
};
const expectSameView = async (
  page: Page,
  before: Awaited<ReturnType<typeof viewOf>>,
) => {
  await expect
    .poll(async () => {
      const { range, scale, boxes } = await viewOf(page);
      if (range !== before.range) return `the range is ${range}`;
      if (scale !== before.scale) return `the scale is ${scale}`;
      if (boxes.length !== before.boxes.length) return `${boxes.length} pins`;
      // By name: the order of the elements follows when each pin was drawn.
      const off = boxes.map(([name, x, y]) => {
        const old = before.boxes.find(([other]) => other === name);
        return old
          ? Math.hypot(x - old[1], y - old[2])
          : Number.POSITIVE_INFINITY;
      });
      return Math.max(...off) < 1.5 ? "same" : `off by ${Math.max(...off)}`;
    })
    .toBe("same");
};

for (const width of WIDTHS) {
  test(`a range taken from the map comes back as it was, ${width}px wide`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: HEIGHT });
    await standAt(page, TOWN);
    await page.goto("/");
    await expect(pins(page)).toHaveCount(5);
    await page.mouse.move(200, 250);
    await page.mouse.down();
    await page.mouse.move(180, 260, { steps: 6 });
    await page.mouse.up();
    await here(page).click();
    await expect(here(page)).toHaveCount(0);
    await expect(page.getByText("選んだ範囲")).toBeVisible();
    await expect(pins(page)).toHaveCount(5);
    await page.waitForTimeout(700);
    const taken = await viewOf(page);

    for (let round = 0; round < 3; round++) {
      await page.getByRole("button", { name: "一覧" }).click();
      await expect(page.getByRole("article")).toHaveCount(5);
      await page.getByRole("button", { name: "地図", exact: true }).click();
      await expectSameView(page, taken);

      await pin(page, "喫茶 水音").click();
      await page.getByRole("article").getByRole("link").click();
      await expect(mapOf(page)).toHaveCount(0);
      await page.goBack();
      await expectSameView(page, taken);

      await page.reload();
      await expectSameView(page, taken);
    }
  });
}

/** Pushes the map without the slide that follows a quick push. */
const pushMap = async (page: Page, x: number, y: number) => {
  await page.mouse.move(60, 250);
  await page.mouse.down();
  await page.mouse.move(60 + x, 250 + y, { steps: 10 });
  await page.waitForTimeout(300);
  await page.mouse.up();
};

for (const [width, down] of [
  [390, 215],
  [1280, 330],
] as const) {
  test(`the range is all that the map shows, ${width}px wide`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: HEIGHT });
    await standAt(page, TOWN);
    await page.goto("/");
    await expect(pins(page)).toHaveCount(5);
    await page.waitForTimeout(700);
    // The place that the app went to is clear of the search bar.
    const search = await page
      .getByRole("button", { name: /地名・駅名・店名で検索/ })
      .boundingBox();
    const opened = await viewOf(page);
    for (const store of await pins(page).all()) {
      const box = await store.boundingBox();
      expect(box?.y).toBeGreaterThan((search?.y ?? 0) + (search?.height ?? 0));
    }

    // The stores at the edge stay, and so does the map.
    await pushMap(page, 0, down);
    const pushed = await viewOf(page);
    const lowest = Math.max(...pushed.boxes.map(([, , bottom]) => bottom));
    expect(lowest).toBeGreaterThan(HEIGHT - 184);
    await here(page).click();
    await expect(page.getByText("選んだ範囲")).toBeVisible();
    await expect(here(page)).toHaveCount(0);
    await expect(pins(page)).toHaveCount(5);
    await page.waitForTimeout(700);
    const taken = await viewOf(page);
    await expectSameView(page, { ...pushed, range: taken.range });

    // It neither shrinks nor widens with every time.
    for (const step of [8, -8, 8, -8]) {
      const before = rangeOf(page);
      await pushMap(page, step, 0);
      await here(page).click();
      await expect.poll(() => rangeOf(page)).not.toBe(before);
      await page.getByRole("button", { name: "一覧" }).click();
      await expect(page.getByRole("article")).toHaveCount(5);
      await page.getByRole("button", { name: "地図", exact: true }).click();
      await expect(pins(page)).toHaveCount(5);
    }
    await expectSameView(page, { ...taken, range: rangeOf(page) });

    // The same place leads back to the same map.
    await page.getByRole("button", { name: "現在地に戻る" }).click();
    await expectSameView(page, opened);
    await pushMap(page, 0, down);
    await expect(here(page)).toBeVisible();
    await page.getByRole("button", { name: "現在地に戻る" }).click();
    await expectSameView(page, opened);
  });
}

test("taking the range again and again does not widen it", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: HEIGHT });
  await standAt(page, TOWN);
  await page.goto("/");
  await expect(pins(page)).toHaveCount(5);
  const spanOf = () => {
    const [, , south = 0, west = 0, north = 0, east = 0] = (rangeOf(page) ?? "")
      .split(",")
      .map(Number);
    return [north - south, east - west] as const;
  };
  const spans: (readonly [number, number])[] = [];
  for (const step of [10, -10, 10, -10]) {
    const before = rangeOf(page);
    await page.mouse.move(200, 250);
    await page.mouse.down();
    await page.mouse.move(200 + step, 250, { steps: 4 });
    await page.mouse.up();
    await here(page).click();
    await expect.poll(() => rangeOf(page)).not.toBe(before);
    spans.push(spanOf());
    await page.getByRole("button", { name: "一覧" }).click();
    await page.getByRole("button", { name: "地図", exact: true }).click();
    await expect(pins(page)).toHaveCount(5);
  }
  const [[height, width] = [0, 0]] = spans;
  for (const [nextHeight, nextWidth] of spans) {
    expect(Math.abs(nextHeight / height - 1)).toBeLessThan(0.01);
    expect(Math.abs(nextWidth / width - 1)).toBeLessThan(0.01);
  }
});

test("a filter changes what covers the map, not the range", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: HEIGHT });
  await standAt(page, TOWN);
  await page.goto("/");
  await expect(pins(page)).toHaveCount(5);
  const range = rangeOf(page);
  await page.getByRole("button", { name: /カテゴリー/ }).click();
  const sheet = page.getByRole("dialog", { name: "カテゴリー" });
  await sheet.getByText("カフェ・スイーツ").click();
  await sheet.getByRole("button", { name: /表示/ }).click();
  await expect(sheet).toHaveCount(0);
  await page.waitForTimeout(1000);
  const filtered = await viewOf(page);
  expect(filtered.range).toBe(range);
  await page.reload();
  await expectSameView(page, filtered);
});

test("the locate button goes back to the location", async ({ page }) => {
  await standAt(page, TOWN);
  await page.goto("/");
  await expect(pins(page)).toHaveCount(5);
  const opened = rangeOf(page);
  const locate = page.getByRole("button", { name: "現在地に戻る" });

  // The range is the same one, and only the map has moved.
  await dragMap(page);
  await expect(here(page)).toBeVisible();
  await locate.click();
  await expect(here(page)).toHaveCount(0);
  expect(rangeOf(page)).toBe(opened);

  await page.context().setGeolocation(NOWHERE);
  await locate.click();
  await expect(
    page.getByRole("heading", { name: "No places found" }),
  ).toBeVisible();
  expect(rangeOf(page)).not.toBe(opened);

  await page.context().clearPermissions();
  await locate.click();
  await expect(page.getByText(/現在地が使えません/)).toBeVisible();
});

test("a late location does not take back a place that was chosen after it", async ({
  page,
}) => {
  await standAt(page, TOWN);
  await page.goto("/");
  await expect(pins(page)).toHaveCount(5);
  await page.evaluate(() => {
    const { geolocation } = navigator;
    const ask = geolocation.getCurrentPosition.bind(geolocation);
    geolocation.getCurrentPosition = (...request) => {
      setTimeout(() => ask(...request), 2000);
    };
  });
  await page.getByRole("button", { name: "現在地に戻る" }).click();
  await chooseStation(page);
  const chosen = rangeOf(page);
  await page.waitForTimeout(2500);
  expect(rangeOf(page)).toBe(chosen);
  await expect(page.getByText("梅田駅", { exact: true })).toBeVisible();
});

test("the place of the range can be chosen again after the map was moved", async ({
  page,
}) => {
  await standAt(page, TOWN);
  await page.goto("/");
  await chooseStation(page);
  const chosen = rangeOf(page);
  // The map has to get there first.
  await page.waitForTimeout(1000);
  await dragMap(page);
  await expect(here(page)).toBeVisible();
  await chooseStation(page);
  await expect(here(page)).toHaveCount(0);
  expect(rangeOf(page)).toBe(chosen);
});

test("the message about the location leaves the next step free", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: HEIGHT });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Choose a location" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "現在地に戻る" }).click();
  await expect(page.getByText(/端末の設定で位置情報/)).toBeVisible();
  await page.getByRole("button", { name: "場所を検索" }).click();
  await expect(page.getByRole("textbox")).toBeFocused();
});

test("a new range without a connection fails on the map, and loads there again", async ({
  page,
}) => {
  await standAt(page, TOWN);
  await page.goto("/");
  await expect(pins(page)).toHaveCount(5);
  await expect(page.getByText("架空の見本の地図")).toBeVisible();
  await page.context().setOffline(true);
  await dragMap(page);
  await here(page).click();
  await expect(page.getByRole("alert")).toContainText("Couldn’t load places");
  const chosen = rangeOf(page);
  const view = page.getByRole("button", { name: "地図", exact: true });
  await expect(view).toHaveAttribute("aria-pressed", "true");

  const retry = page.getByRole("button", { name: "再読み込み" });
  await retry.click();
  await expect(page.getByRole("alert")).toContainText("Couldn’t load places");
  await page.context().setOffline(false);
  await retry.click();
  await expect(pins(page)).toHaveCount(5);
  await expect(view).toHaveAttribute("aria-pressed", "true");
  expect(rangeOf(page)).toBe(chosen);
});

test("without a location, Japan can be searched, moved and located again", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Choose a location" }),
  ).toBeVisible();
  await expect(page.getByText("日本全国")).toBeVisible();
  await page.getByRole("button", { name: "場所を検索" }).click();
  await expect(page.getByRole("textbox")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("textbox")).toHaveCount(0);

  await dragMap(page);
  await expect(here(page)).toBeVisible();

  await standAt(page, TOWN);
  await page.getByRole("button", { name: "現在地に戻る" }).click();
  await expect(pins(page)).toHaveCount(5);
});

test("without a location, a part of the map can be chosen", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByText("架空の見本の地図")).toBeVisible();
  await dragMap(page);
  await here(page).click();
  // Every seeded town is in Japan.
  await expect(page.getByText("Showing nearby places first")).toBeVisible();
});

test("pins that cover each other lead closer, down to a list of them", async ({
  page,
}) => {
  await standAt(page, CROWDED_TOWN);
  await page.goto("/");
  const groups = mapOf(page).getByRole("button", { name: /^お店\d+件$/ });
  await expect(groups.first()).toBeVisible();
  await expect(page.getByText("Showing nearby places first")).toBeVisible();
  const total = async () => {
    const names = await pins(page).evaluateAll((all) =>
      all.map((one) => one.getAttribute("aria-label") ?? ""),
    );
    return names.reduce(
      (sum, name) => sum + Number(/^お店(\d+)件$/.exec(name)?.[1] ?? 1),
      0,
    );
  };
  await expect.poll(total).toBe(300);

  const alone = mapOf(page).getByRole("button", { name: /^見本の店/ });
  const count = await alone.count();
  await groups.first().click();
  await expect.poll(() => alone.count()).toBeGreaterThan(count);
  await expect.poll(total).toBe(300);
  await expect(here(page)).toBeVisible();
});

test("stores at one place are chosen from a list", async ({ page }) => {
  await standAt(page, TOWN);
  // The seed has no two stores at one place, so the answer puts them there.
  await page.route(SERVER_FUNCTIONS, async (route) => {
    const response = await route.fetch();
    const body = await response.text();
    await route.fulfill({
      response,
      body: body
        .replaceAll(/35\.0\d{4,}/g, "35.0089")
        .replaceAll(/135\.7\d{4,}/g, "135.7663"),
    });
  });
  await page.goto("/");
  await mapOf(page).getByRole("button", { name: "お店5件" }).click();
  const sheet = page.getByRole("dialog", { name: "この場所のお店" });
  await sheet.getByRole("button", { name: /紙と活字/ }).click();
  await expect(sheet).toHaveCount(0);
  await expect(page.getByRole("article")).toContainText("紙と活字");
  await expect(pin(page, "紙と活字")).toHaveAttribute("aria-pressed", "true");
  await expect(pin(page, "お店4件")).toBeVisible();
});

test("a device without WebGL lists the stores", async ({ page }) => {
  await page.addInitScript(() => {
    const { getContext } = HTMLCanvasElement.prototype;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      type: string,
      ...rest: unknown[]
    ) {
      return type.startsWith("webgl")
        ? null
        : Reflect.apply(getContext, this, [type, ...rest]);
    } as typeof getContext;
  });
  await standAt(page, TOWN);
  await page.goto("/");
  await expect(page.getByText(/地図を表示できません/)).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(5);
  await page.getByRole("button", { name: "地図", exact: true }).click();
  await expect(page.getByText(/地図を表示できません/)).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(5);
});

test("the stores are listed while the map can't be loaded, and it can be tried again", async ({
  page,
}) => {
  await standAt(page, TOWN);
  await page.route(TILES, (route) => route.abort());
  await page.goto("/");
  await expect(page.getByText(/地図を表示できません/)).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(5);

  await page.unroute(TILES);
  await page.getByRole("button", { name: "地図", exact: true }).click();
  await expect(pins(page)).toHaveCount(5);
  await expect(page.getByText("架空の見本の地図")).toBeVisible();
});

test("the code of the map can be loaded again after a failure", async ({
  page,
}) => {
  await standAt(page, TOWN);
  await page.route("**/assets/map-*.js", (route) => route.abort());
  await page.goto("/");
  await expect(page.getByText(/地図を表示できません/)).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(5);

  await page.unroute("**/assets/map-*.js");
  await page.getByRole("button", { name: "地図", exact: true }).click();
  await expect(pins(page)).toHaveCount(5);
});

test("the map says that it loads, and that it failed", async ({ page }) => {
  await standAt(page, TOWN);
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(SERVER_FUNCTIONS, async (route) => {
    await held;
    await route.abort();
  });
  await page.goto("/");
  await expect(page.getByRole("status").getByText("読み込み中")).toBeVisible();
  release();
  await expect(page.getByRole("alert")).toContainText("Couldn’t load places");
  await page.unroute(SERVER_FUNCTIONS);
  await page.getByRole("button", { name: "再読み込み" }).click();
  await expect(pins(page)).toHaveCount(5);
});

test("the archive of the map is served in ranges", async ({ request }) => {
  const get = (range?: string) =>
    request.get("/map/tiles.pmtiles", {
      headers: range ? { Range: range } : {},
    });
  const whole = await get();
  expect(whole.status()).toBe(200);
  const bytes = await whole.body();

  const part = await get("bytes=2-6");
  expect(part.status()).toBe(206);
  expect(part.headers()["content-range"]).toBe(`bytes 2-6/${bytes.length}`);
  expect(part.headers().etag).toBe(whole.headers().etag);
  expect(await part.body()).toEqual(bytes.subarray(2, 7));

  const behind = await get(`bytes=${bytes.length}-`);
  expect(behind.status()).toBe(416);
  expect(behind.headers()["content-range"]).toBe(`bytes */${bytes.length}`);
});

for (const width of WIDTHS) {
  test(`the map fits a ${width}px wide screen`, async ({ page }) => {
    await page.setViewportSize({ width, height: HEIGHT });
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: "Choose a location" }),
    ).toBeInViewport({ ratio: 1 });
    expect(await layoutProblems(page)).toEqual([]);

    await standAt(page, TOWN);
    await page.goto("/");
    await expect(pins(page)).toHaveCount(5);
    // Every store of the range can be tapped without moving the map.
    for (const store of await pins(page).all()) {
      await expect(store).toBeInViewport({ ratio: 1 });
      await store.click({ trial: true });
    }

    await page.goto("/?categories=cafe,food,bar,shopping,beauty,experience");
    await pin(page, "喫茶 水音").click();
    await expect(page.getByRole("article")).toBeInViewport({ ratio: 1 });
    await page.mouse.move(60, 300);
    await page.mouse.down();
    await page.mouse.move(100, 330, { steps: 4 });
    await page.mouse.up();
    await expect(here(page)).toBeInViewport({ ratio: 1 });
    expect(await layoutProblems(page)).toEqual([]);
  });
}
