import { sampleListings, sampleNow, sampleTowns, ukTowns } from "@app/shared";
import { expect, test } from "vitest";
import {
  allTownLinks,
  countedTiles,
  landingCards,
  storeLinkFromLookup,
  tileTowns,
  townLinks,
  townTiles,
  townWeekendCounts,
} from "./landing.logic";

test("links each town to its town page", () => {
  expect(townLinks(ukTowns()).slice(0, 2)).toEqual([
    { slug: "london", name: "London", href: "/whats-on/london" },
    { slug: "manchester", name: "Manchester", href: "/whats-on/manchester" },
  ]);
  expect(townLinks([{ slug: "stoke-on-trent", name: "Stoke-on-Trent", lat: 53, lng: -2.2 }])[0]?.href).toBe(
    "/whats-on/stoke-on-trent",
  );
});

test("lists every UK town once, sorted by name", () => {
  const links = allTownLinks(ukTowns());
  expect(links).toHaveLength(35);
  expect(new Set(links.map((link) => link.slug)).size).toBe(35);
  expect(links[0]).toEqual({ slug: "aberdeen", name: "Aberdeen", href: "/whats-on/aberdeen" });
  expect(links.at(-1)?.name).toBe("York");
  const names = links.map((link) => link.name);
  expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, "en-GB")));
});

test("tiles the eight mockup towns from the UK towns, in the mockup's order", () => {
  expect(tileTowns(ukTowns()).map((town) => town.slug)).toEqual([
    "london",
    "manchester",
    "leeds",
    "birmingham",
    "glasgow",
    "bristol",
    "edinburgh",
    "liverpool",
  ]);
});

test("a tile links to its town page and gives the sample weekend count while the sample data is in use", () => {
  const tiles = townTiles(ukTowns(), sampleListings(), sampleNow);
  expect(tiles).toHaveLength(8);
  expect(tiles[2]).toEqual({
    slug: "leeds",
    name: "Leeds",
    href: "/whats-on/leeds",
    text: "18 sidequests this weekend",
  });
});

test("without sample data a tile just says what it opens", () => {
  const tiles = townTiles(ukTowns(), null, sampleNow);
  expect(tiles.map((tile) => tile.text)).toEqual(Array(8).fill("What’s on this weekend"));
  expect(tiles[2]?.href).toBe("/whats-on/leeds");
});

test("with real counts a tile gives its town's number, and says what it opens when its number is missing", () => {
  const tiles = countedTiles(ukTowns(), { london: 42, leeds: 1, glasgow: 0, nowhere: 5 });
  expect(tiles.map((tile) => tile.text)).toEqual([
    "42 sidequests this weekend",
    "What’s on this weekend",
    "1 sidequest this weekend",
    "What’s on this weekend",
    "0 sidequests this weekend",
    "What’s on this weekend",
    "What’s on this weekend",
    "What’s on this weekend",
  ]);
  expect(tiles[0]).toEqual({
    slug: "london",
    name: "London",
    href: "/whats-on/london",
    text: "42 sidequests this weekend",
  });
});

test("with no counts at all every tile says what it opens", () => {
  expect(countedTiles(ukTowns(), null).map((tile) => tile.text)).toEqual(Array(8).fill("What’s on this weekend"));
});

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
