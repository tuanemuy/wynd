/**
 * Draws the icons of the app into `public/icons`: the word "wynd" in Manrope,
 * in the colors of spec/design/tokens.md. Run it again when either changes.
 *
 * Usage: node scripts/icons.mjs
 * `PLAYWRIGHT_CHROMIUM_PATH` names an installed browser.
 */
import { mkdir, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { chromium } from "@playwright/test";

const DOCK = "#302f31";
const SURFACE = "#ffffff";

/** `width` is that of the word, as a part of the icon. */
const ICONS = [
  { file: "icon-192.png", size: 192, width: 0.7, corner: 0.22 },
  { file: "icon-512.png", size: 512, width: 0.7, corner: 0.22 },
  // Devices cut these to a shape of their own, which keeps the middle 80%.
  { file: "icon-maskable-512.png", size: 512, width: 0.56, corner: 0 },
  { file: "apple-touch-icon.png", size: 180, width: 0.66, corner: 0 },
];

const directory = path.join(import.meta.dirname, "../public/icons");
const font = await readFile(
  createRequire(import.meta.url).resolve(
    "@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2",
  ),
);

const { PLAYWRIGHT_CHROMIUM_PATH } = process.env;
const browser = await chromium.launch(
  PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: PLAYWRIGHT_CHROMIUM_PATH } : {},
);
try {
  await mkdir(directory, { recursive: true });
  const page = await browser.newPage();
  for (const { file, size, width, corner } of ICONS) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<style>
      @font-face { font-family: M; font-weight: 200 800; src: url(data:font/woff2;base64,${font.toString("base64")}); }
      body { margin: 0; }
      div { display: grid; place-items: center; height: ${size}px; border-radius: ${size * corner}px; background: ${DOCK}; }
      span { color: ${SURFACE}; font: 600 100px/1 M; letter-spacing: -0.03em; }
    </style><div><span>wynd</span></div>`);
    await page.evaluate(async (wanted) => {
      await document.fonts.load("600 100px M", "wynd");
      const word = document.querySelector("span");
      const scale = wanted / word.getBoundingClientRect().width;
      word.style.fontSize = `${100 * scale}px`;
    }, size * width);
    await page.screenshot({
      path: path.join(directory, file),
      omitBackground: true,
    });
  }
} finally {
  await browser.close();
}
