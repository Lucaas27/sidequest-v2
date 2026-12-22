// Makes the six pictures for the App Store, and the same six for Google Play, from the app itself, so none is edited by
// hand. Run it again when a pictured screen changes: node apps/mobile/store/make-screenshots.mjs
// It builds the web version first, which can take a few minutes. To use one that is already built, give its folder:
// node apps/mobile/store/make-screenshots.mjs <folder>
// It needs the internet for the sample photos, and Playwright's Chromium: npx playwright install chromium, or
// PLAYWRIGHT_BROWSERS_PATH set to where one is.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { PhoneState } from "@app/shared";
import { borderWidth, fontSize, fonts, lineHeight, radius, space, themeFor } from "@app/ui";
import { chromium } from "@playwright/test";

const mobile = fileURLToPath(new URL("..", import.meta.url));

// Sizes are in points; `dots` is how many dots each point gets. `side` is the room left and right of the phone screen,
// `headline` the size of the words above it, and `margin` the room left and right of those words.
const stores = [
  // 1290x2796.
  {
    folder: "screenshots/",
    width: 430,
    height: 932,
    dots: 3,
    side: space[5],
    headline: fontSize.hero,
    margin: space[5] + space[6],
  },
  // 1080x1920. Google's picture is much shorter, so the headline keeps to one line and the phone screen is narrower.
  {
    folder: "google-play/screenshots/",
    width: 432,
    height: 768,
    dots: 2.5,
    side: space[7],
    headline: fontSize.xxl,
    margin: space[4],
  },
];
// The phone screen is as wide as an iPhone and as tall as the room between its clock and its home bar.
const phone = { width: 390, height: 765 };

// How big the phone screen is inside a store's picture.
function shownSize({ width, side }) {
  const shownWidth = width - 2 * (side + space[2] + borderWidth);
  return { width: shownWidth, height: (shownWidth * phone.height) / phone.width };
}

// The same place the app keeps its choices: PHONE_STATE_KEY in src/store/phone-state.tsx.
const phoneStateKey = "sidequest.phoneState.v1";
const savedIds = [
  "lds-ghosts-lantern-walk",
  "lds-cellar-room-jazz",
  "lds-millennium-ice-rink",
  "lds-relaxed-panto",
  "lds-yorkshire-dales-day-trip",
];
const filters = { day: "today", time: "any", budget: "any", moods: [], maxKm: "any", familyFirst: false };
const person = { townSlug: "leeds", townPicked: true, savedIds, moods: ["lively", "foodDrink"], filters };

// In display order. `shows` is text that must be on the screen before its picture is taken.
const shots = [
  { file: "1-explore.png", headline: "Find something on tonight", path: "/", shows: "What’s on tonight" },
  {
    file: "2-quiz.png",
    headline: "Three questions, one plan",
    path: "/quiz",
    choices: { filters: { ...filters, time: "evening", budget: "under20", moods: ["lively", "foodDrink"] } },
    shows: "Question 1 of 3",
  },
  {
    file: "3-map.png",
    headline: "See what’s near you",
    path: "/map",
    // Without these moods one price would lie half off the edge of the map.
    choices: { filters: { ...filters, moods: ["lively", "outdoorsy"] } },
    taps: ["£14: Ghosts of Old Leeds lantern walk"],
    shows: "Ghosts of Old Leeds lantern walk",
  },
  {
    file: "4-details.png",
    headline: "Know before you go",
    path: "/listing/lds-ghosts-lantern-walk",
    shows: "Ghosts of Old Leeds lantern walk",
  },
  { file: "5-saved.png", headline: "Save it, get a reminder", path: "/saved", shows: "Late jazz at the Cellar Room" },
  {
    file: "6-dark.png",
    headline: "Easy on the eyes at night",
    path: "/listing/lds-cellar-room-jazz",
    scheme: "dark",
    shows: "Late jazz at the Cellar Room",
  },
];

// Words that would mean a developer link, a preview or an error got into a picture.
const unwanted = /developer|preview|couldn.t|try again|went wrong|has gone|unmatched/i;

function exportWeb(folder) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith("EXPO_PUBLIC_")));
  const built = spawnSync("npx", ["expo", "export", "--platform", "web", "--output-dir", folder], {
    cwd: mobile,
    env: { ...env, APP_VARIANT: "production", EXPO_NO_DOTENV: "1", CI: "1" },
    stdio: "inherit",
  });
  if (built.status !== 0) throw new Error("The web version could not be built.");
}

// A computer without Apple's or Google's fonts picks any font it has for -apple-system, which can cut letters off and
// has no bold. This gives the whole app one complete font. On a computer without it, the app's next choice is used.
// A browser also squeezes the names in the tab bar until the bottom of a p is gone; a phone gives them their full height.
const likeAPhone = `<style>
  @font-face { font-family: "-apple-system"; font-weight: 400; src: local("Liberation Sans"); }
  @font-face { font-family: "-apple-system"; font-weight: 600 700; src: local("Liberation Sans Bold"); }
  [data-testid^="tab-"] > :last-child { flex-shrink: 0; font-family: "-apple-system", system-ui, sans-serif; }
</style></head>`;

const types = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".png": "image/png" };

// Any address that is not a file gets index.html, which then opens the right screen.
async function serve(folder) {
  const root = resolve(folder);
  const index = join(root, "index.html");
  if (!existsSync(index)) throw new Error(`There is no built web version in ${root}.`);
  const page = readFileSync(index, "utf8").replace("</head>", likeAPhone);
  const server = createServer((request, response) => {
    const asked = resolve(join(root, decodeURIComponent(new URL(request.url, "http://localhost").pathname)));
    const isFile = asked.startsWith(root + sep) && existsSync(asked) && statSync(asked).isFile();
    const file = isFile ? asked : index;
    response.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream" });
    response.end(isFile ? readFileSync(file) : page);
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  return { server, origin: `http://127.0.0.1:${server.address().port}` };
}

// Opens one screen as a person would see it and photographs it. Stops when a photo is missing or anything went wrong.
async function photographScreen(browser, origin, store, shot) {
  const { file, path, shows, scheme = "light", choices = {}, taps = [] } = shot;
  const context = await browser.newContext({
    viewport: phone,
    // The screen is photographed at the size it is shown, so nothing is stretched.
    deviceScaleFactor: (store.dots * shownSize(store).width) / phone.width,
    colorScheme: scheme,
    locale: "en-GB",
    timezoneId: "Europe/London",
    reducedMotion: "reduce",
  });
  try {
    const kept = JSON.stringify(PhoneState.parse({ ...person, ...choices }));
    await context.addInitScript(([key, value]) => localStorage.setItem(key, value), [phoneStateKey, kept]);
    const page = await context.newPage();
    page.setDefaultTimeout(15_000);
    const problems = [];
    page.on("pageerror", (error) => problems.push(error.message));
    page.on("console", (message) => message.type() === "error" && problems.push(message.text()));
    page.on("requestfailed", (request) => problems.push(`${request.url()} did not load`));
    page.on("response", (response) => response.ok() || problems.push(`${response.url()} gave ${response.status()}`));
    // Sample data needs only the app's own files and the photos. Anything else means it was built with a server.
    page.on("request", (request) => {
      const { protocol, origin: from, hostname } = new URL(request.url());
      const expected = protocol === "data:" || from === origin || hostname === "images.unsplash.com";
      if (!expected) problems.push(`${request.url()} should not be asked for`);
    });

    await page.goto(origin + path);
    for (const name of taps) await page.getByRole("button", { name, exact: true }).click();
    await page.getByText(shows).filter({ visible: true }).first().waitFor();
    await page.waitForLoadState("networkidle");
    // The app takes a broken photo off the screen, so `problems` already has those. This finds any still there.
    const photos = await page.evaluate(async () => {
      const images = [...document.images];
      const decoded = await Promise.allSettled(images.map((image) => image.decode()));
      await document.fonts.ready;
      return {
        count: images.length,
        broken: images.filter((_, i) => decoded[i].status === "rejected").map((i) => i.src),
      };
    });
    for (const address of photos.broken) problems.push(`${address} cannot be shown`);
    if (photos.count === 0) problems.push("no photo is on the screen");
    const words = await page.locator("#root").textContent();
    if (unwanted.test(words)) problems.push(`the screen says "${words.match(unwanted)[0]}"`);
    if (problems.length > 0) throw new Error(`${file}: ${problems.join("; ")}`);
    return await page.screenshot({ animations: "disabled" });
  } finally {
    await context.close();
  }
}

// The headline above the screen, in a plain frame with a line round it.
function layout(store, { headline, scheme = "light" }, screen) {
  const theme = themeFor(scheme);
  const shown = shownSize(store);
  return `<!doctype html><style>
    * { box-sizing: border-box; margin: 0; }
    body {
      height: ${store.height}px; padding: 0 ${store.side}px ${space[6]}px; background: ${theme.background};
      display: flex; flex-direction: column;
    }
    h1 {
      flex: 1; display: flex; align-items: center; justify-content: center; padding-top: ${space[4]}px;
      margin: 0 ${store.margin - store.side}px;
      color: ${theme.text}; font: 600 ${store.headline}px/${lineHeight.heading} ${fonts.heading.web};
      text-align: center;
    }
    h1 span { text-wrap: balance; }
    div {
      padding: ${space[2]}px; background: ${theme.card}; border: ${borderWidth}px solid ${theme.line};
      border-radius: ${radius.card}px;
    }
    img {
      display: block; width: ${shown.width}px; height: ${shown.height}px;
      border-radius: ${radius.card - space[2]}px;
    }
  </style><h1><span>${headline}</span></h1><div><img src="data:image/png;base64,${screen.toString("base64")}"></div>`;
}

async function compose(browser, store, shot, screen) {
  const page = await browser.newPage({
    viewport: { width: store.width, height: store.height },
    deviceScaleFactor: store.dots,
  });
  try {
    await page.setContent(layout(store, shot, screen));
    await page.evaluate(() => document.images[0].decode());
    return await page.screenshot();
  } finally {
    await page.close();
  }
}

const given = process.argv[2];
const folder = given ?? mkdtempSync(join(tmpdir(), "sidequest-web-"));
let server;
let browser;
try {
  if (!given) exportWeb(folder);
  const site = await serve(folder);
  server = site.server;
  browser = await chromium.launch();
  // Every picture is made before any is written, so a failure never leaves a mix of old and new ones.
  const pictures = [];
  for (const store of stores) {
    for (const shot of shots) {
      const screen = await photographScreen(browser, site.origin, store, shot);
      pictures.push({ file: store.folder + shot.file, bytes: await compose(browser, store, shot, screen) });
    }
  }
  for (const { file, bytes } of pictures) {
    const path = fileURLToPath(new URL(file, import.meta.url));
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, bytes);
    console.log(`${file} ${bytes.readUInt32BE(16)}x${bytes.readUInt32BE(20)}`);
  }
} finally {
  await browser?.close();
  server?.closeAllConnections();
  server?.close();
  if (!given) rmSync(folder, { recursive: true, force: true });
}
