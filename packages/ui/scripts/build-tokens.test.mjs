import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { buildTokens } from "./build-tokens.mjs";

// The same shape as design/tokens.json.
const fixture = {
  color: {
    light: { primary: "#B6201B", background: "#FFF8F7" },
    dark: { primary: "#FFB4AA", background: "#1E100E" },
    brand: { cobalt: "#2347C9" },
  },
  font: {
    heading: "system serif",
    body: "system sans",
    size: { sm: 14, md: 16 },
    lineHeight: { heading: 1.2, body: 1.5 },
  },
  space: { 1: 4, 2: 8 },
  radius: { card: 20, pill: 999 },
  border: { width: 1, color: "line" },
  shadow: "none",
  touchTarget: { ios: 44, android: 48 },
  breakpoint: { wide: 900 },
};

test("turns the design pack shape into named exports", () => {
  const out = buildTokens(fixture);
  assert.match(out, /export const colors = \{\s*primary: "#B6201B",\s*background: "#FFF8F7"/);
  assert.match(out, /export const darkColors = \{\s*primary: "#FFB4AA",\s*background: "#1E100E"/);
  assert.match(out, /export const brandColors = \{\s*cobalt: "#2347C9"/);
  assert.match(out, /export const space = \{\s*"1": 4,\s*"2": 8/);
  assert.match(out, /export const radius = \{\s*card: 20,\s*pill: 999/);
  assert.match(out, /export const fontSize = \{\s*sm: 14,\s*md: 16/);
  assert.match(out, /export const lineHeight = \{\s*heading: 1.2,\s*body: 1.5/);
  assert.match(out, /export const borderWidth = 1;/);
  assert.match(out, /export const touchTarget = \{\s*ios: 44,\s*android: 48/);
  assert.match(out, /export const breakpoint = \{\s*wide: 900/);
});

test("refuses a colour that is not a hex string", () => {
  const bad = (part) => ({ ...fixture, color: { ...fixture.color, ...part } });
  assert.throws(() => buildTokens(bad({ light: { primary: "red" } })), /color\.light\.primary/);
  assert.throws(() => buildTokens(bad({ dark: { primary: 12 } })), /color\.dark\.primary/);
});

test("refuses a missing section and a non-numeric size", () => {
  assert.throws(() => buildTokens({ ...fixture, color: { light: {}, brand: {} } }), /color\.dark/);
  assert.throws(() => buildTokens({ ...fixture, space: { 1: "4px" } }), /space\.1/);
  assert.throws(() => buildTokens({ ...fixture, border: { width: "1px" } }), /border\.width/);
});

test("the light and dark sets name the same colours", () => {
  assert.throws(
    () => buildTokens({ ...fixture, color: { ...fixture.color, dark: { primary: "#FFB4AA" } } }),
    /background/,
  );
});

test("the default tokens have the same shape as the design pack", () => {
  const defaults = JSON.parse(readFileSync(new URL("../tokens.default.json", import.meta.url), "utf8"));
  assert.doesNotThrow(() => buildTokens(defaults));
});

test("src/tokens.ts is up to date with design/tokens.json", () => {
  const design = JSON.parse(readFileSync(new URL("../../../design/tokens.json", import.meta.url), "utf8"));
  const generated = readFileSync(new URL("../src/tokens.ts", import.meta.url), "utf8");
  assert.equal(generated, buildTokens(design), "run `npm run build:tokens -w @app/ui`");
});
