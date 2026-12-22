// Draws every app icon and Google Play's banner from the Loop mark, so no picture is edited by hand. Run it again when
// the mark or its colours change: node apps/mobile/store/make-icons.mjs
// It needs Playwright's Chromium: npx playwright install chromium, or PLAYWRIGHT_BROWSERS_PATH set to where one is.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { brandColors, fonts, space } from "@app/ui";
import { chromium } from "@playwright/test";

const { cobalt, sun, route } = brandColors;

// The same shapes as apps/web/src/site/loop-mark.tsx, on its 32 by 32 grid, without the blue square.
const mark = (sunColor, routeColor) => `
  <circle cx="23" cy="9.5" r="4" fill="${sunColor}" />
  <path d="M7 25c5 0 3-7 9-7s4-6 9-5" stroke="${routeColor}" stroke-width="2.4" fill="none" stroke-linecap="round" />
  <circle cx="7" cy="25" r="2" fill="${routeColor}" />`;

// No rounded corners: Apple and Google round the square themselves.
const square = `<rect width="32" height="32" fill="${cobalt}" />${mark(sun, route)}`;

// Which part of the grid fills the picture, as an SVG viewBox.
const wholeSquare = "0 0 32 32";
// Android crops the icon to a shape of the phone maker's choice and promises to keep only a middle circle, 66% wide.
// The smallest circle around the mark is 28.3 wide with its centre at 15.7, 16.55. On a 50 wide view it takes 57%,
// which leaves the same space around the mark as on an iPhone.
const insideAndroidCircle = "-9.3 -8.45 50 50";
// A reminder icon is tiny and is never cropped, so the mark nearly fills it.
const nearlyFull = "4 4.25 24 24";

const icons = [
  // Apple refuses an icon with a see-through channel.
  { file: "../assets/icon.png", size: 1024, viewBox: wholeSquare, shapes: square, seeThrough: false },
  {
    file: "../assets/adaptive-foreground.png",
    size: 1024,
    viewBox: insideAndroidCircle,
    shapes: mark(sun, route),
    seeThrough: true,
  },
  // Android uses only the shape of these two and picks the colour itself.
  {
    file: "../assets/adaptive-monochrome.png",
    size: 1024,
    viewBox: insideAndroidCircle,
    shapes: mark(route, route),
    seeThrough: true,
  },
  {
    file: "../assets/notification-icon.png",
    size: 96,
    viewBox: nearlyFull,
    shapes: mark(route, route),
    seeThrough: true,
  },
  // Google Play asks for a PNG with a see-through channel, even though the blue square covers all of it.
  { file: "google-play/icon.png", size: 512, viewBox: wholeSquare, shapes: square, seeThrough: true },
];

// Google Play's banner: the mark beside the name and the promise, on the icon's blue. Google may crop the edges, so
// everything sits in the middle. It has no words about price or rank, which Google does not allow.
const banner = { file: "google-play/feature-graphic.png", width: 1024, height: 500 };
const bannerPage = `<!doctype html><style>
  body {
    margin: 0; height: ${banner.height}px; background: ${cobalt}; color: ${route};
    display: flex; align-items: center; justify-content: center; gap: ${space[7]}px;
    font-family: ${fonts.heading.web}; line-height: 1.2;
  }
  b { display: block; font-size: 112px; font-weight: 600; letter-spacing: -0.01em; }
  span { font-size: 56px; }
</style>
<svg width="260" height="260" viewBox="${nearlyFull}">${mark(sun, route)}</svg>
<div><b>Sidequest</b><span>Go off script.</span></div>`;

// Runs in the page. A canvas always saves the see-through channel, even when every point is solid.
async function drawOnCanvas({ svg, size }) {
  const image = new Image();
  image.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  canvas.getContext("2d").drawImage(image, 0, 0);
  return canvas.toDataURL("image/png").split(",")[1];
}

// A picture of the page itself never has the channel when the page is solid.
async function photograph(page, { html, width, height }) {
  await page.setViewportSize({ width, height });
  await page.setContent(html);
  return page.screenshot();
}

function save(file, picture, width, height) {
  const path = fileURLToPath(new URL(file, import.meta.url));
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, picture);
  console.log(`${file} ${width}x${height}`);
}

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  for (const { file, size, viewBox, shapes, seeThrough } of icons) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${viewBox}">${shapes}</svg>`;
    const picture = seeThrough
      ? Buffer.from(await page.evaluate(drawOnCanvas, { svg, size }), "base64")
      : await photograph(page, {
          html: `<style>body{margin:0}svg{display:block}</style>${svg}`,
          width: size,
          height: size,
        });
    save(file, picture, size, size);
  }
  save(banner.file, await photograph(page, { html: bannerPage, ...banner }), banner.width, banner.height);
} finally {
  await browser.close();
}
