import { expect, test } from "vitest";
import { appListingUrl, pickPageUrl } from "./index.ts";

test("appListingUrl opens a listing in the app and names its town", () => {
  expect(appListingUrl("sidequest-v2", "skiddle-42264908", "leeds")).toBe(
    "sidequest-v2://listing/skiddle-42264908?town=leeds",
  );
});

test("appListingUrl encodes the id and the town, so neither can change the address", () => {
  expect(appListingUrl("sidequest-v2", "viator-a/b?c", "stoke&trent")).toBe(
    "sidequest-v2://listing/viator-a%2Fb%3Fc?town=stoke%26trent",
  );
});

test("pickPageUrl gives a pick its own page on the website", () => {
  expect(pickPageUrl("https://site.test", "leeds", "skiddle-42264908")).toBe(
    "https://site.test/whats-on/leeds/skiddle-42264908",
  );
});

test("pickPageUrl encodes the id, so it stays one part of the address", () => {
  expect(pickPageUrl("https://site.test", "leeds", "viator-a/b?c#d%")).toBe(
    "https://site.test/whats-on/leeds/viator-a%2Fb%3Fc%23d%25",
  );
});
