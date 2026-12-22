import { expect, test } from "vitest";
import { downloadButtons, storeLinkFromLookup } from "./site.logic";

const none = { appStore: null, googlePlay: null };

test("says coming soon on both stores while the app is in neither", () => {
  expect(downloadButtons(none)).toEqual([
    { store: "App Store", lead: "Coming soon on the", text: "Coming soon on the App Store", href: null },
    { store: "Google Play", lead: "Coming soon on", text: "Coming soon on Google Play", href: null },
  ]);
});

test("links to each store page once there is one", () => {
  const appStore = "https://apps.apple.com/app/id123456789";
  const googlePlay = "https://play.google.com/store/apps/details?id=com.example.sample";
  expect(downloadButtons({ appStore, googlePlay })).toEqual([
    { store: "App Store", lead: "Download on the", text: "Download on the App Store", href: appStore },
    { store: "Google Play", lead: "Get it on", text: "Get it on Google Play", href: googlePlay },
  ]);
});

test("never links to anything but an https address", () => {
  for (const href of ["javascript:alert(1)", "http://apps.apple.com/app/id1", "//evil.example", "not a link", ""]) {
    const buttons = downloadButtons({ appStore: href, googlePlay: href });
    expect(buttons.map((button) => button.href)).toEqual([null, null]);
  }
});

const live = (url: unknown) => ({ resultCount: 1, results: [{ trackViewUrl: url }] });

test("takes the store page from Apple's answer when the app is live", () => {
  const url = "https://apps.apple.com/us/app/sample/id123456789?uo=4";
  expect(storeLinkFromLookup(live(url))).toBe(url);
});

test("finds no link while Apple knows no such app, or when the answer is not what was asked for", () => {
  expect(storeLinkFromLookup({ resultCount: 0, results: [] })).toBeNull();
  expect(storeLinkFromLookup(null)).toBeNull();
  expect(storeLinkFromLookup("nope")).toBeNull();
  expect(storeLinkFromLookup({ resultCount: 1, results: [{}] })).toBeNull();
});

test("only links to a page on apps.apple.com over https", () => {
  for (const url of [
    "http://apps.apple.com/app/id1",
    "https://evil.example/app/id1",
    "https://apps.apple.com.evil.example/app/id1",
    "javascript:alert(1)",
    42,
  ]) {
    expect(storeLinkFromLookup(live(url))).toBeNull();
  }
});
