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
const loading = (page: Page) =>
  page.getByRole("status").getByText("読み込み中");
const TILES = "**/map/tiles.pmtiles";
/** Waits for the range that a move of the map leads to. */
const moveRange = async (page: Page, move: () => Promise<void>) => {
  const before = rangeOf(page);
  await move();
  await expect.poll(() => rangeOf(page)).not.toBe(before);
};
/** Waits until the map has stood still for a moment. */
const atRest = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        let last = "";
        let frames = 0;
        const look = () => {
          const now = Array.from(
            document.querySelectorAll<HTMLElement>(".maplibregl-marker"),
            ({ style }) => style.transform,
          ).join();
          frames = now === last ? frames + 1 : 0;
          last = now;
          if (frames === 12) resolve();
          else requestAnimationFrame(look);
        };
        look();
      }),
  );
/** Pushes the map without the slide that follows a quick push. */
const pushMap = async (page: Page, x: number, y: number) => {
  await page.mouse.move(60, 250);
  await page.mouse.down();
  await page.mouse.move(60 + x, 250 + y, { steps: 10 });
  await page.waitForTimeout(300);
  await page.mouse.up();
};
const fingerAt = async (page: Page, x: number, y: number) => {
  const session = await page.context().newCDPSession(page);
  const send = (type: "touchStart" | "touchMove" | "touchEnd", at?: number) =>
    session.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: at === undefined ? [] : [{ x: x + at, y }],
    });
  return {
    down: () => send("touchStart", 0),
    /** To the right of where it came down. */
    move: async (from: number, to: number) => {
      for (let at = from + 4; at <= to; at += 4) await send("touchMove", at);
    },
    up: async () => {
      await send("touchEnd");
    },
  };
};
/** The requests for stores from now on. */
const recordRequests = (page: Page): string[] => {
  const requests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/_serverFn/")) requests.push(request.url());
  });
  return requests;
};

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
  const opened = rangeOf(page);
  await expect(pin(page, "喫茶 水音")).toHaveAttribute("aria-pressed", "true");
  const card = page.getByRole("article");
  await expect(card).toContainText("喫茶 水音");
  await expect(card).toContainText("カフェ・スイーツ");

  await pin(page, "紙と活字").click();
  await expect(card).toHaveCount(1);
  await expect(card).toContainText("紙と活字");

  await page.mouse.click(30, 200);
  await expect(card).toHaveCount(0);
  expect(rangeOf(page)).toBe(opened);
});

test("a selected pin comes out from under the card", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 600 });
  await standAt(page, TOWN);
  await page.goto("/");
  await expect(pins(page)).toHaveCount(5);
  await atRest(page);
  // Also after the person has moved it once.
  await moveRange(page, () => pushMap(page, 10, 20));
  await expect(loading(page)).toHaveCount(0);
  await expect(pins(page)).toHaveCount(5);
  const opened = rangeOf(page);
  const requests = recordRequests(page);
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
  expect(rangeOf(page)).toBe(opened);
  expect(requests).toEqual([]);
});

const NORTH_OF_TOWN = { ...TOWN, latitude: 35.0119 };
const filterBy = async (page: Page, category: string) => {
  await page.getByRole("button", { name: /カテゴリー/ }).click();
  const sheet = page.getByRole("dialog", { name: "カテゴリー" });
  await sheet.getByText(category, { exact: true }).click();
  await sheet.getByRole("button", { name: /表示/ }).click();
  await expect(sheet).toHaveCount(0);
};
const expectClearOfCard = async (page: Page, name: string) => {
  const store = pin(page, name);
  await expect(store).toHaveAttribute("aria-pressed", "true");
  const shown = await store.boundingBox();
  const view = await page.getByRole("group", { name: "表示" }).boundingBox();
  expect((shown?.y ?? 0) + (shown?.height ?? 0)).toBeLessThan(view?.y ?? 0);
};
for (const [width, height, place] of [
  [390, 600, TOWN],
  [1280, HEIGHT, NORTH_OF_TOWN],
] as const) {
  test(`a selected pin stays clear of the card when a filter fits the map again, ${width} by ${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await standAt(page, place);
    await page.goto("/");
    await expect(pins(page)).toHaveCount(5);
    await atRest(page);
    await pin(page, "立ち飲み たかせ").click();
    await atRest(page);
    await filterBy(page, "お酒");
    await page.waitForTimeout(1500);
    await expectClearOfCard(page, "立ち飲み たかせ");
  });
}

test("a selected pin comes out from under the card after one move that follows another", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 600 });
  await standAt(page, TOWN);
  await page.goto("/");
  await expect(pins(page)).toHaveCount(5);
  await atRest(page);
  await pin(page, "立ち飲み たかせ").click();
  await atRest(page);
  await filterBy(page, "お酒");
  await page.waitForTimeout(150);
  await page.getByRole("button", { name: "現在地に戻る" }).click();
  await page.waitForTimeout(1500);
  await expectClearOfCard(page, "立ち飲み たかせ");
});

for (const late of [
  "the location",
  "the location on the way there",
  "a filter",
  "a retry",
] as const) {
  test(`the stores of ${late} leave the map where the person moved it with a store selected`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: HEIGHT });
    await standAt(page, TOWN);
    await page.goto("/");
    await expect(pins(page)).toHaveCount(5);
    await atRest(page);
    await pin(page, "喫茶 水音").click();
    await atRest(page);
    await moveRange(page, () => pushMap(page, 20, 0));
    await expect(loading(page)).toHaveCount(0);

    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    if (late === "the location") {
      await page.route(SERVER_FUNCTIONS, async (route) => {
        await held;
        await route.continue();
      });
      await standAt(page, NORTH_OF_TOWN);
      await page.getByRole("button", { name: "現在地に戻る" }).click();
      await page.waitForTimeout(700);
    }
    if (late === "the location on the way there") {
      await standAt(page, NORTH_OF_TOWN);
      await moveRange(page, () =>
        page.getByRole("button", { name: "現在地に戻る" }).click(),
      );
      // The pins are there before the map is.
      await page.waitForTimeout(200);
    }
    if (late === "a retry") await page.context().setOffline(true);
    await moveRange(page, async () => {
      if (late !== "the location on the way there") {
        return pushMap(page, 0, 260);
      }
      // Keys move the map on at once. A hand that lands on it stops it first.
      await mapOf(page).locator("canvas").focus();
      for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowUp");
    });
    release();
    if (late === "a filter") await filterBy(page, "カフェ・スイーツ");
    if (late === "a retry") {
      await expect(page.getByRole("alert")).toBeVisible();
      await page.context().setOffline(false);
      await page.getByRole("button", { name: "再読み込み" }).click();
    }
    await page.waitForTimeout(1500);
    const moved = await viewOf(page);
    expect(moved.boxes.length).toBeGreaterThan(0);
    await page.reload();
    await expectSameView(page, moved);
  });
}

test("a map that is moved right after a store is chosen stays there", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: HEIGHT });
  await standAt(page, TOWN);
  await page.goto("/");
  await expect(pins(page)).toHaveCount(5);
  await atRest(page);
  await moveRange(page, () => pushMap(page, 20, 0));
  await expect(loading(page)).toHaveCount(0);
  const range = rangeOf(page);
  await pin(page, "喫茶 水音").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  for (let i = 0; i < 4; i++) {
    await page.waitForTimeout(40);
    await page.keyboard.press("ArrowUp");
  }
  await expect.poll(() => rangeOf(page)).not.toBe(range);
  await page.waitForTimeout(1500);
  const moved = await viewOf(page);
  await page.reload();
  await expectSameView(page, moved);
});

test("a map that is let go beside its canvas is searched at once", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: HEIGHT });
  await standAt(page, TOWN);
  await page.goto("/");
  await expect(pins(page)).toHaveCount(5);
  await atRest(page);
  await pin(page, "喫茶 水音").click();
  await atRest(page);
  for (const spot of [
    page.getByText("架空の見本の地図"),
    page.getByRole("button", { name: /地名・駅名・店名で検索/ }),
  ]) {
    const box = await spot.boundingBox();
    if (!box) throw new Error("It is not there");
    await moveRange(page, async () => {
      await page.mouse.move(60, 400);
      await page.mouse.down();
      await page.mouse.move(box.x + 20, box.y + box.height / 2, { steps: 10 });
      await page.mouse.up();
    });
  }
});

test("a finger that came down on a pin moves the map on when new stores come", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: HEIGHT });
  await standAt(page, CROWDED_TOWN);
  await page.goto("/");
  const group = mapOf(page)
    .getByRole("button", { name: /^お店\d+件$/ })
    .first();
  await expect(group).toBeVisible();
  await atRest(page);
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(SERVER_FUNCTIONS, async (route) => {
    await held;
    await route.continue();
  });
  await moveRange(page, () => pushMap(page, 40, 30));
  await expect(loading(page)).toBeVisible();
  const before = rangeOf(page);

  const box = await group.boundingBox();
  if (!box) throw new Error("No pin");
  const finger = await fingerAt(page, box.x + box.width / 2, box.y + 18);
  await finger.down();
  await finger.move(0, 20);
  release();
  await expect(loading(page)).toHaveCount(0);
  await atRest(page);
  await finger.move(20, 80);
  await page.waitForTimeout(300);
  await moveRange(page, finger.up);
  // The map went as far as the finger.
  const [from = [], to = []] = [before, rangeOf(page)].map((range) =>
    (range ?? "").split(",").map(Number),
  );
  const [, lng = 0, , , , , zoom = 0] = from;
  const pixels = ((lng - (to[1] ?? 0)) * 512 * 2 ** zoom) / 360;
  expect(pixels).toBeGreaterThan(70);
});

test("the arrow keys go on moving the map when the pin with the focus is gone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: HEIGHT });
  await standAt(page, TOWN);
  await page.goto("/");
  await expect(pins(page)).toHaveCount(5);
  await pin(page, "喫茶 水音").focus();
  await expect(async () => {
    await moveRange(page, () => page.keyboard.press("ArrowRight"));
    await expect(pin(page, "喫茶 水音")).toHaveCount(0, { timeout: 500 });
  }).toPass();
  await moveRange(page, () => page.keyboard.press("ArrowRight"));
});

test("the arrow keys go on moving the map when the pin with the focus becomes one of a group", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: HEIGHT });
  // One of the two is at the right edge, and the other just beyond it.
  await page.goto(
    "/?range=35.007823,135.73786,34.9575,135.70971,35.05812,135.76601,12.25",
  );
  await expect(pin(page, "紙と活字")).toBeVisible();
  await atRest(page);
  await pin(page, "紙と活字").focus();
  await moveRange(page, () => page.keyboard.press("ArrowRight"));
  await expect(pin(page, "紙と活字")).toHaveCount(0);
  await moveRange(page, () => page.keyboard.press("ArrowRight"));
});

test("a finger that rests on a pin while the location comes can still move the map", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: HEIGHT });
  await standAt(page, TOWN);
  const location = await holdLocation(page);
  await page.goto("/");
  await location.answer();
  await expect(pins(page)).toHaveCount(5);
  await atRest(page);
  const first = rangeOf(page);
  await location.hold();
  await standAt(page, NORTH_OF_TOWN);
  await page.getByRole("button", { name: "現在地に戻る" }).click();

  const box = await pin(page, "喫茶 水音").boundingBox();
  if (!box) throw new Error("No pin");
  const finger = await fingerAt(page, box.x + box.width / 2, box.y + 18);
  await finger.down();
  await location.answer();
  await expect.poll(() => rangeOf(page)).not.toBe(first);
  await atRest(page);
  await finger.move(0, 80);
  await page.waitForTimeout(300);
  await moveRange(page, finger.up);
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

test("moving the map looks for the stores that it shows", async ({ page }) => {
  await standAt(page, TOWN);
  await page.goto("/");
  await expect(pins(page)).toHaveCount(5);
  await atRest(page);
  const opened = rangeOf(page);
  const requests = recordRequests(page);

  // A press that comes while one starts is lost.
  await page.evaluate(() => {
    const start = document.startViewTransition.bind(document);
    document.startViewTransition = (...change) => {
      document.body.dataset.transitions = "started";
      return start(...change);
    };
  });

  // Nothing is looked for while the map is held.
  await page.mouse.move(200, 250);
  await page.mouse.down();
  await page.mouse.move(140, 330, { steps: 6 });
  await page.waitForTimeout(300);
  expect(rangeOf(page)).toBe(opened);
  expect(requests).toEqual([]);
  const before = await pin(page, "喫茶 水音").boundingBox();

  await page.mouse.up();
  await expect.poll(() => rangeOf(page)).not.toBe(opened);
  await expect(page.getByText("選んだ範囲")).toBeVisible();
  await expect(loading(page)).toHaveCount(0);
  await expect(pins(page)).toHaveCount(5);
  expect(requests).toHaveLength(1);
  await expect(page.locator("[data-transitions]")).toHaveCount(0);
  // What was visible is the range, so the map stays where it is.
  await page.waitForTimeout(700);
  const after = await pin(page, "喫茶 水音").boundingBox();
  expect(Math.abs((after?.x ?? 0) - (before?.x ?? 0))).toBeLessThan(3);
  expect(Math.abs((after?.y ?? 0) - (before?.y ?? 0))).toBeLessThan(3);

  // The distances are from the new center.
  await page.getByRole("button", { name: "一覧" }).click();
  await expect(page.getByRole("article")).toHaveCount(5);
  await expect(page.getByText("280 m")).toHaveCount(0);
});

test("every way to move the map looks for the stores again", async ({
  page,
}) => {
  await standAt(page, TOWN);
  await page.goto("/");
  await expect(pins(page)).toHaveCount(5);
  await atRest(page);
  const zoomOf = () => Number((rangeOf(page) ?? "").split(",")[6]);

  await page.mouse.move(600, 400);
  await moveRange(page, () => page.mouse.wheel(0, 100));
  let zoom = zoomOf();
  await moveRange(page, () => page.mouse.dblclick(600, 400));
  expect(zoomOf()).toBeGreaterThan(zoom);
  zoom = zoomOf();
  await mapOf(page).locator("canvas").focus();
  await moveRange(page, () => page.keyboard.press("-"));
  expect(zoomOf()).toBeLessThan(zoom);
  zoom = zoomOf();
  await moveRange(page, () => page.keyboard.press("ArrowLeft"));
  expect(zoomOf()).toBe(zoom);
});

test("a new range leaves the map to the person who still moves it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: HEIGHT });
  await standAt(page, TOWN);
  await page.goto("/");
  await expect(pins(page)).toHaveCount(5);
  await atRest(page);
  await pin(page, "喫茶 水音").click();
  const card = page.getByRole("article");
  await expect(card).toContainText("喫茶 水音");

  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(SERVER_FUNCTIONS, async (route) => {
    await held;
    await route.continue();
  });
  await moveRange(page, () => pushMap(page, 20, 0));
  // What was there stays until the next stores are.
  await expect(loading(page)).toBeVisible();
  await expect(pins(page)).toHaveCount(5);
  await expect(card).toContainText("喫茶 水音");

  await moveRange(page, () => pushMap(page, 20, 0));
  const last = await viewOf(page);
  await page.mouse.move(60, 250);
  await page.mouse.down();
  await page.mouse.move(100, 250, { steps: 4 });
  const during = await pin(page, "紙と活字").boundingBox();
  release();
  await expect(loading(page)).toHaveCount(0);
  await atRest(page);
  expect(await pin(page, "紙と活字").boundingBox()).toEqual(during);
  expect(rangeOf(page)).toBe(last.range);
  await page.waitForTimeout(300);
  await moveRange(page, () => page.mouse.up());
  await expect(card).toContainText("喫茶 水音");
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
    await atRest(page);
    await moveRange(page, () => pushMap(page, -20, 10));
    await expect(page.getByText("選んだ範囲")).toBeVisible();
    await expect(pins(page)).toHaveCount(5);
    await atRest(page);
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

test("a range that is taken from close by comes back as it was", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: HEIGHT });
  await standAt(page, TOWN);
  await page.goto("/");
  await expect(pins(page)).toHaveCount(5);
  await atRest(page);
  const box = await pin(page, "喫茶 水音").boundingBox();
  if (!box) throw new Error("No pin");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height);
  const zoomOf = () => Number((rangeOf(page) ?? "").split(",")[6]);
  while (!(zoomOf() > 18)) {
    await moveRange(page, () => page.mouse.wheel(0, -600));
  }
  for (const step of [7, 11]) {
    await moveRange(page, () => pushMap(page, step, -step));
    await expect(loading(page)).toHaveCount(0);
    await atRest(page);
    const taken = await viewOf(page);
    expect(taken.boxes.length).toBeGreaterThan(0);
    await page.reload();
    await expectSameView(page, taken);
  }
});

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
    await atRest(page);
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
    await moveRange(page, () => pushMap(page, 0, down));
    await expect(page.getByText("選んだ範囲")).toBeVisible();
    await expect(loading(page)).toHaveCount(0);
    await expect(pins(page)).toHaveCount(5);
    const taken = await viewOf(page);
    const lowest = Math.max(...taken.boxes.map(([, , bottom]) => bottom));
    expect(lowest).toBeGreaterThan(HEIGHT - 184);

    // It neither shrinks nor widens with every time.
    for (const step of [8, -8, 8, -8]) {
      await moveRange(page, () => pushMap(page, step, 0));
      await page.getByRole("button", { name: "一覧" }).click();
      await expect(page.getByRole("article")).toHaveCount(5);
      await page.getByRole("button", { name: "地図", exact: true }).click();
      await expect(pins(page)).toHaveCount(5);
    }
    await expectSameView(page, { ...taken, range: rangeOf(page) });

    // The same place leads back to the same map.
    await page.getByRole("button", { name: "現在地に戻る" }).click();
    await expectSameView(page, opened);
    await moveRange(page, () => pushMap(page, 0, down));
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
    await moveRange(page, () => pushMap(page, step, 0));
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

  await moveRange(page, () => dragMap(page));
  await locate.click();
  await expect.poll(() => rangeOf(page)).toBe(opened);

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

/** Keeps every answer about the location back until `answer`. */
const holdLocation = async (page: Page) => {
  await page.addInitScript(() => {
    const { geolocation } = navigator;
    const ask = geolocation.getCurrentPosition.bind(geolocation);
    let isHeld = true;
    const waiting: (() => void)[] = [];
    geolocation.getCurrentPosition = (...request) => {
      if (isHeld) waiting.push(() => ask(...request));
      else ask(...request);
    };
    Object.assign(window, {
      holdLocation: (hold: boolean) => {
        isHeld = hold;
        for (const go of hold ? [] : waiting.splice(0)) go();
      },
    });
  });
  const hold = (on: boolean) =>
    page.evaluate((isOn) => Reflect.get(window, "holdLocation")(isOn), on);
  return { hold: () => hold(true), answer: () => hold(false) };
};
/** Lets go of the map while it is pushed, so that it slides on. */
const flickMap = async (page: Page) => {
  await page.mouse.move(200, 250);
  await page.mouse.down();
  await page.mouse.move(350, 450, { steps: 5 });
  await page.mouse.up();
};

test("a late location does not take back a map that was moved after it", async ({
  page,
}) => {
  await standAt(page, TOWN);
  const location = await holdLocation(page);
  await page.goto("/");
  await expect(page.getByText("Finding your location…")).toBeVisible();
  await expect(page.getByText("架空の見本の地図")).toBeVisible();
  await page.mouse.move(200, 250);
  await page.mouse.down();
  await page.mouse.move(140, 330, { steps: 6 });
  await location.answer();
  await page.waitForTimeout(300);
  expect(rangeOf(page)).toBeNull();
  await moveRange(page, () => page.mouse.up());
  const zoom = Number((rangeOf(page) ?? "").split(",")[6]);
  expect(zoom).toBeLessThan(8);

  await location.hold();
  const locate = page.getByRole("button", { name: "現在地に戻る" });
  await locate.click();
  await expect(locate).toHaveAttribute("aria-busy", "true");
  await moveRange(page, () => dragMap(page));
  await expect(locate).toHaveAttribute("aria-busy", "false");
  const last = rangeOf(page);
  await location.answer();
  await page.waitForTimeout(700);
  expect(rangeOf(page)).toBe(last);
});

test("a hand that holds the map while the location comes can still move it", async ({
  page,
}) => {
  await standAt(page, TOWN);
  const location = await holdLocation(page);
  await page.goto("/");
  await expect(page.getByText("架空の見本の地図")).toBeVisible();
  await page.mouse.move(200, 250);
  await page.mouse.down();
  await location.answer();
  await expect(pins(page)).toHaveCount(5);
  await atRest(page);
  await moveRange(page, async () => {
    await page.mouse.move(260, 290, { steps: 6 });
    await page.mouse.up();
  });
  await expect(page.getByText("選んだ範囲")).toBeVisible();
});

test("a screen that turns while the map is moved still leads to a range", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: HEIGHT });
  await standAt(page, TOWN);
  const location = await holdLocation(page);
  await page.goto("/");
  await expect(page.getByText("架空の見本の地図")).toBeVisible();
  await page.mouse.move(200, 250);
  await page.mouse.down();
  await page.mouse.move(140, 330, { steps: 6 });
  await moveRange(page, () =>
    page.setViewportSize({ width: HEIGHT, height: 390 }),
  );
  await page.mouse.up();
  await location.answer();
  await expect(page.getByText("選んだ範囲")).toBeVisible();
});

test("the locate button ends a zoom of the wheel that began before it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: HEIGHT });
  await standAt(page, TOWN);
  await page.goto("/");
  await expect(pins(page)).toHaveCount(5);
  await atRest(page);
  const opened = await viewOf(page);
  const locate = page.getByRole("button", { name: "現在地に戻る" });
  // The wheel turns the map for 200 ms, and lets go of it after 200 more.
  for (const wait of [0, 100, 250, 350]) {
    await page.mouse.move(200, 250);
    for (let tick = 0; tick < 3; tick++) await page.mouse.wheel(0, -100);
    await page.waitForTimeout(wait);
    await locate.dispatchEvent("click");
    await page.waitForTimeout(1200);
    await expectSameView(page, opened);
  }
});

test("a map that slides on does not call back from a store that is opened", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: HEIGHT });
  await standAt(page, TOWN);
  await page.goto("/");
  await expect(pins(page)).toHaveCount(5);
  await atRest(page);
  await pin(page, "喫茶 水音").click();
  await atRest(page);
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/assets/*.js", async (route) => {
    await held;
    await route.continue();
  });
  await flickMap(page);
  await page.getByRole("article").getByRole("link").dispatchEvent("click");
  await expect(page).toHaveURL("/stores/seed-mizune");
  // The slide ends on the map, which stays until the store is there.
  await page.waitForTimeout(1500);
  release();
  await expect(
    page.getByRole("heading", { level: 1, name: "喫茶 水音" }),
  ).toBeVisible();
  await expect(page).toHaveURL("/stores/seed-mizune");
});

for (const [leaves, end] of [
  ["a move", "before"],
  ["a move", "after"],
  ["the location", "after"],
] as const) {
  test(`${leaves} that comes ${end} the screen of a store takes the place of the map leaves no trace on the way back`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: HEIGHT });
    await standAt(page, TOWN);
    const location = await holdLocation(page);
    await page.goto("/");
    await location.answer();
    await expect(pins(page)).toHaveCount(5);
    await atRest(page);
    await pin(page, "喫茶 水音").click();
    await atRest(page);
    await moveRange(page, () => pushMap(page, 30, 40));
    await expect(loading(page)).toHaveCount(0);
    await atRest(page);
    const left = await viewOf(page);
    await page.route(SERVER_FUNCTIONS, () => {});
    const link = page.getByRole("article").getByRole("link");
    if (leaves === "the location") {
      await location.hold();
      await page.getByRole("button", { name: "現在地に戻る" }).click();
    } else {
      await page.mouse.move(200, 250);
      await page.mouse.down();
      await page.mouse.move(240, 300, { steps: 5 });
      await page.waitForTimeout(300);
    }
    await link.dispatchEvent("click");
    if (end === "after") await expect(mapOf(page)).toBeHidden();
    await (leaves === "a move" ? page.mouse.up() : location.answer());
    await expect(page).toHaveURL("/stores/seed-mizune");
    await expect(mapOf(page)).toBeHidden();
    await page.goBack();
    await page.waitForTimeout(700);
    await expectSameView(page, left);
  });
}

test("the locate button goes back to the location from a selected store", async ({
  page,
}) => {
  await standAt(page, TOWN);
  await page.goto("/");
  await expect(pins(page)).toHaveCount(5);
  await atRest(page);
  await pin(page, "喫茶 水音").click();
  await atRest(page);
  // With the pin of the store in sight.
  const opened = await viewOf(page);
  await moveRange(page, () => pushMap(page, 40, 50));
  await page.waitForTimeout(700);
  await page.getByRole("button", { name: "現在地に戻る" }).click();
  await page.waitForTimeout(1500);
  await expectSameView(page, opened);
});

test("the locate button takes the map out of the hand that moves it", async ({
  page,
}) => {
  await standAt(page, TOWN);
  await page.goto("/");
  await expect(pins(page)).toHaveCount(5);
  await atRest(page);
  const first = rangeOf(page);
  const opened = await viewOf(page);
  await page.mouse.move(200, 250);
  await page.mouse.down();
  await page.mouse.move(140, 330, { steps: 6 });
  await page.getByRole("button", { name: "現在地に戻る" }).press("Enter");
  await page.waitForTimeout(200);
  await page.mouse.up();
  await page.waitForTimeout(900);
  expect(rangeOf(page)).toBe(first);
  await expectSameView(page, opened);
});

test("a map that fails while it is moved leaves the search for the location", async ({
  page,
}) => {
  await standAt(page, TOWN);
  const location = await holdLocation(page);
  let fail = () => {};
  const failing = new Promise<void>((resolve) => {
    fail = resolve;
  });
  await page.route(TILES, async (route) => {
    await failing;
    await route.abort();
  });
  await page.goto("/");
  await expect(mapOf(page).locator("canvas")).toBeVisible();
  await page.mouse.move(200, 250);
  await page.mouse.down();
  await page.mouse.move(140, 330, { steps: 6 });
  fail();
  await location.answer();
  await expect(page.getByText(/地図を表示できません/)).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(5);
});

for (const answer of ["at once", "after the slide"] as const) {
  test(`the locate button ends a slide that began before it, answered ${answer}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: HEIGHT });
    await standAt(page, TOWN);
    const location = await holdLocation(page);
    await page.goto("/");
    await location.answer();
    await expect(pins(page)).toHaveCount(5);
    await atRest(page);
    const opened = await viewOf(page);
    const locate = page.getByRole("button", { name: "現在地に戻る" });
    if (answer === "after the slide") await location.hold();
    const before = rangeOf(page);
    await flickMap(page);
    // Without the wait of Playwright for a control that stands still.
    await locate.dispatchEvent("click");
    if (answer === "after the slide") {
      await expect.poll(() => rangeOf(page)).not.toBe(before);
      await expect(locate).toHaveAttribute("aria-busy", "true");
      await location.answer();
    }
    await expect(locate).toHaveAttribute("aria-busy", "false");
    await page.waitForTimeout(1200);
    await expectSameView(page, opened);
  });
}

test("the place of the range can be chosen again after the map was moved", async ({
  page,
}) => {
  await standAt(page, TOWN);
  await page.goto("/");
  await chooseStation(page);
  const chosen = rangeOf(page);
  // The map has to get there first.
  await page.waitForTimeout(1000);
  await moveRange(page, () => dragMap(page));
  await chooseStation(page);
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
  await moveRange(page, () => dragMap(page));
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
  await expect(page.getByText("架空の見本の地図")).toBeVisible();

  await moveRange(page, () => dragMap(page));

  await standAt(page, TOWN);
  await page.getByRole("button", { name: "現在地に戻る" }).click();
  await expect(pins(page)).toHaveCount(5);
});

test("without a location, the map can be moved to a part of it", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByText("架空の見本の地図")).toBeVisible();
  await moveRange(page, () => dragMap(page));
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
  await moveRange(page, () => groups.first().click());
  await expect.poll(() => alone.count()).toBeGreaterThan(count);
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
  await expect(loading(page)).toBeVisible();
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
    await moveRange(page, () => pushMap(page, 40, 30));
    await expect(loading(page)).toHaveCount(0);
    await expect(page.getByRole("article")).toBeInViewport({ ratio: 1 });
    expect(await layoutProblems(page)).toEqual([]);
  });
}
