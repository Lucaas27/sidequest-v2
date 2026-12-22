import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "vite";
import { afterAll, beforeAll, expect, test } from "vitest";

// What search engines, shared links and the browser tab read from the built front page.
let outDir: string;
let page: Document;

beforeAll(async () => {
  outDir = mkdtempSync(join(tmpdir(), "web-index-"));
  await build({ mode: "production", logLevel: "silent", build: { outDir, emptyOutDir: true } });
  page = new DOMParser().parseFromString(readFileSync(join(outDir, "index.html"), "utf8"), "text/html");
});
afterAll(() => rmSync(outDir, { recursive: true, force: true }));

const content = (selector: string) => page.querySelector(selector)?.getAttribute("content");
const href = (selector: string) => page.querySelector(selector)?.getAttribute("href");

test("the front page says what Sidequest is", () => {
  expect(page.documentElement.lang).toBe("en-GB");
  expect(page.title).toBe("Sidequest: What's On Near Me");
  expect(content('meta[name="description"]')).toMatch(/^Find something to do near you.*UK\.$/);
});

test("a shared link to the front page has the same title and description", () => {
  expect(content('meta[property="og:title"]')).toBe("Sidequest: What's On Near Me");
  expect(content('meta[property="og:description"]')).toMatch(/^Find something to do near you/);
  expect(content('meta[property="og:description"]')).toBe(content('meta[name="description"]'));
});

test("the front page links to the tab icon, and the build holds it", () => {
  expect(href('link[rel="icon"]')).toBe("/icon.svg");
  expect(readFileSync(join(outDir, "icon.svg"), "utf8")).toContain("<svg");
});

test("the home screen icon is 180 by 180 and opaque", () => {
  expect(href('link[rel="apple-touch-icon"]')).toBe("/apple-touch-icon.png");
  const png = readFileSync(join(outDir, "apple-touch-icon.png"));
  expect(png.toString("latin1", 1, 4)).toBe("PNG");
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([180, 180]);
  // Colour type 2 is plain RGB, with no see-through channel.
  expect(png[25]).toBe(2);
});
