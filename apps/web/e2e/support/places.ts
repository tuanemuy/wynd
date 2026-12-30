import type { Page } from "@playwright/test";

/** Where the stores of `seed/stores.ts` are. */
export const TOWN = { latitude: 35.0089, longitude: 135.7663 };
export const CROWDED_TOWN = { latitude: 35.6595, longitude: 139.7005 };
/** The stores here have no photos. */
export const TOWN_WITHOUT_PHOTOS = { latitude: 34.7024, longitude: 135.4959 };
export const NOWHERE = { latitude: 43, longitude: 142.5 };

/** Where the map and its pins are. */
export const mapOf = (page: Page) =>
  page.getByRole("region", { name: "地図のお店" });

/** Pushes the map to the side and down, as a finger does. */
export async function dragMap(page: Page): Promise<void> {
  await page.mouse.move(200, 250);
  await page.mouse.down();
  await page.mouse.move(140, 330, { steps: 6 });
  await page.mouse.up();
}

export async function standAt(page: Page, place: typeof TOWN): Promise<void> {
  await page.context().grantPermissions(["geolocation"]);
  await page.context().setGeolocation(place);
}

export const SERVER_FUNCTIONS = "**/_serverFn/**";
/** The widths and the height a screen is checked at. */
export const WIDTHS = [375, 390, 768, 1280];
export const HEIGHT = 851;

/** What a person can't reach or read: cut off at the side, or too small. */
export const layoutProblems = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const problems: string[] = [];
    const { scrollWidth, clientWidth } = document.documentElement;
    if (scrollWidth > clientWidth) problems.push("scrolls sideways");
    for (const control of document.querySelectorAll("a, button")) {
      // What is behind an open dialog, or in one that is closed.
      const { width: shown } = control.getBoundingClientRect();
      const modal = document.querySelector("dialog[open]");
      if (shown === 0 || (modal && !modal.contains(control))) continue;
      const name = control.getAttribute("aria-label") ?? control.textContent;
      // The link of a card covers the card.
      const target = control.closest("article") ?? control;
      const { left, right, width, height } = target.getBoundingClientRect();
      if (left < 0 || right > clientWidth) problems.push(`${name}: cut off`);
      if (width < 44 || height < 44) problems.push(`${name}: too small`);
    }
    return problems;
  });
