import assert from "node:assert/strict";
import { test } from "node:test";
import { fonts, themeFor } from "./theme.ts";

test("the light theme has the approved light colours", () => {
  const light = themeFor("light");
  assert.equal(light.primary, "#B6201B"); // deep red
  assert.equal(light.secondary, "#006A63"); // teal
  assert.equal(light.background, "#FFF8F7"); // blush
  assert.equal(light.text, "#271816");
});

test("the dark theme has the approved dark colours", () => {
  const dark = themeFor("dark");
  assert.equal(dark.primary, "#FFB4AA");
  assert.equal(dark.secondary, "#80D5CB");
  assert.equal(dark.background, "#1E100E");
  assert.equal(dark.text, "#F9DCD8");
});

test("both themes name the same colours", () => {
  assert.deepEqual(Object.keys(themeFor("dark")).sort(), Object.keys(themeFor("light")).sort());
});

test("headings use the system serif and body the system sans on each platform", () => {
  assert.equal(fonts.heading.ios, "ui-serif");
  assert.equal(fonts.heading.android, "serif");
  assert.equal(fonts.heading.web, '"New York", ui-serif, "Iowan Old Style", "Noto Serif", Georgia, serif');
  assert.equal(fonts.body.ios, "System");
  assert.equal(fonts.body.android, "sans-serif");
  assert.equal(fonts.body.web, '-apple-system, system-ui, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif');
});
