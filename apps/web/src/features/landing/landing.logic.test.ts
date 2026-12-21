import { sampleListings, sampleNow, sampleTowns } from "@app/shared";
import { expect, test } from "vitest";
import { landingCards, storeLinkFromLookup, townWeekendCounts } from "./landing.logic";

test("counts this weekend's sample listings for each of the eight towns, in the order given", () => {
  const counts = townWeekendCounts(sampleListings(), sampleTowns(), sampleNow);
  expect(counts.map((town) => town.name)).toEqual([
    "London",
    "Manchester",
    "Leeds",
    "Birmingham",
    "Glasgow",
    "Bristol",
    "Edinburgh",
    "Liverpool",
  ]);
  const leeds = counts.find((town) => town.slug === "leeds");
  expect(leeds).toEqual({ slug: "leeds", name: "Leeds", count: 18, text: "18 sidequests this weekend" });
  expect(counts.find((town) => town.slug === "london")?.text).toBe("1 sidequest this weekend");
});

test("a town with nothing on this weekend says so with a zero", () => {
  expect(townWeekendCounts([], sampleTowns(), sampleNow)[0]?.text).toBe("0 sidequests this weekend");
});

test("shows the three Leeds sample cards from the mockup, written with the shared text rules", () => {
  expect(landingCards(sampleListings(), sampleTowns(), sampleNow)).toEqual([
    {
      id: "lds-christmas-night-market",
      title: "Christmas Night Market and Live Folk",
      photo: expect.stringMatching(/^https:\/\//),
      when: "Today, 17:00",
      price: "Free",
      distance: "0.7 km",
      labels: [{ text: "Free", tone: "free" }, { text: "Family" }],
    },
    {
      id: "lds-ghosts-lantern-walk",
      title: "Ghosts of Old Leeds lantern walk",
      photo: expect.stringMatching(/^https:\/\//),
      when: "Today, 19:30",
      price: "£14",
      distance: "0.9 km",
      labels: [{ text: "Adults only" }],
    },
    {
      id: "lds-relaxed-panto",
      title: "Relaxed panto: Jack and the Beanstalk",
      photo: expect.stringMatching(/^https:\/\//),
      when: "Tomorrow, 14:00",
      price: "From £12",
      distance: "1.0 km",
      labels: [{ text: "Family" }, { text: "Accessible / relaxed" }],
    },
  ]);
});

test("fills up to three cards from the soonest listings when the mockup's three are missing", () => {
  const others = sampleListings().filter((listing) => !listing.id.startsWith("lds-"));
  const cards = landingCards(others, sampleTowns(), sampleNow);
  expect(cards).toHaveLength(3);
  expect(landingCards([], sampleTowns(), sampleNow)).toEqual([]);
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
