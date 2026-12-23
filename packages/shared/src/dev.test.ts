import { describe, expect, it, test } from "vitest";
import {
  approxChosen,
  approxListings,
  approxSpot,
  fakeListings,
  groupListings,
  groupSpot,
  itemsForState,
  listingsForState,
} from "./dev.ts";
import { defaultFilters } from "./filters.ts";
import { distanceText, priceText, whenText } from "./format.logic.ts";
import { Listing } from "./listing.ts";
import { distanceKm } from "./place.logic.ts";
import { exploreSections } from "./sections.logic.ts";

test("jump-to-state gives empty, few and many item lists", () => {
  expect(itemsForState("empty")).toEqual([]);
  expect(itemsForState("few")).toHaveLength(3);
  expect(itemsForState("many")).toHaveLength(50);
});

test("generated items are valid and stable", () => {
  expect(itemsForState("many")[0]).toEqual(itemsForState("many")[0]);
  expect(itemsForState("many")[0].title.length).toBeGreaterThan(0);
});

describe("fake listings for jump-to-state", () => {
  it("gives empty, few and many listing lists", () => {
    expect(listingsForState("empty")).toEqual([]);
    expect(listingsForState("few")).toHaveLength(3);
    expect(listingsForState("many")).toHaveLength(50);
  });

  it("makes listings that pass the shared listing check, with their own ids", () => {
    const many = listingsForState("many");
    for (const l of many) expect(Listing.safeParse(l).error?.issues ?? [], l.id).toEqual([]);
    expect(new Set(many.map((l) => l.id)).size).toBe(many.length);
  });

  it("is stable and mixes undated, weekly, free and adults-only listings", () => {
    expect(fakeListings(50)).toEqual(fakeListings(50));
    const many = listingsForState("many");
    expect(many.some((l) => !l.dateConfirmed)).toBe(true);
    expect(many.some((l) => l.recurring !== null)).toBe(true);
    expect(many.some((l) => l.labels.includes("free"))).toBe(true);
    expect(many.some((l) => l.labels.includes("adultsOnly"))).toBe(true);
  });
});

const leeds = { lat: 53.7997, lng: -1.5492 };
const truro = { lat: 50.2632, lng: -5.051 };
const evening = "2027-03-09T17:00:00+00:00";
// Winter, summer, late at night, just after midnight, and the nights the clocks change.
const nows = [
  evening,
  "2027-07-14T09:00:00+01:00",
  "2027-07-14T23:50:00+01:00",
  "2027-07-15T00:10:00+01:00",
  "2027-03-28T00:30:00+00:00",
  "2027-10-31T23:30:00+00:00",
];

function expectAllToday(make: typeof groupListings, now: string) {
  for (const center of [leeds, truro]) {
    const all = make(now, center);
    for (const l of all) {
      expect(Listing.safeParse(l).error?.issues ?? [], l.id).toEqual([]);
      expect(distanceKm(center, l)).toBeLessThan(1.5);
    }
    expect(new Set(all.map((l) => l.id)).size).toBe(all.length);
    expect(exploreSections(all, defaultFilters, center, now).count).toBe(all.length);
  }
}

describe("fake listings for several sidequests at one spot", () => {
  it("puts the mockup's three at one spot, today", () => {
    const spot = groupListings(evening, leeds).filter((l) => groupSpot.includes(l.id));
    expect(spot.map((l) => [l.title, whenText(l, evening), l.venue, l.priceGBP])).toEqual([
      ["Vinyl and mince pies", "Today, 18:30", "The Cellar Room", 0],
      ["Late jazz at the Cellar Room", "Today, 21:00", "The Cellar Room", 8],
      ["Open decks night", "Today, 22:30", "The Cellar Room", 5],
    ]);
    expect(new Set(spot.map((l) => `${l.lat},${l.lng}`)).size).toBe(1);
  });

  it("has two others close together, and some on their own", () => {
    const others = groupListings(evening, leeds).filter((l) => !groupSpot.includes(l.id));
    // At the usual 200 points per km, 0.15 km is 30 points: less than a pin is wide.
    const near = others.filter((l) => others.some((o) => o !== l && distanceKm(l, o) < 0.15));
    expect(near).toHaveLength(2);
    expect(others.length - near.length).toBeGreaterThanOrEqual(3);
  });

  it.each(nows)("is valid, near the point and all under Today at %s", (now) => expectAllToday(groupListings, now));
});

describe("fake listings with approximate places", () => {
  const all = approxListings(evening, leeds);
  const chosen = all.find((l) => l.id === approxChosen) as Listing;
  // How many others stand within some km of a listing.
  const near = (l: Listing, km: number) => all.filter((o) => o !== l && distanceKm(l, o) < km);

  it("has the mockup's silent disco tour", () => {
    expect(chosen).toMatchObject({ title: "Silent disco walking tour", source: "viator", approxPlace: true });
    expect(chosen.meetingPoint).toMatch(/^Visits /);
    expect(whenText(chosen, evening)).toBe("Today, 20:00");
    expect(priceText(chosen)).toBe("From £16");
    expect(distanceText(distanceKm(leeds, chosen), chosen)).toBe("about 0.4 km");
  });

  it("puts one approximate and one exact at the same spot", () => {
    const spot = all.filter((l) => approxSpot.includes(l.id));
    expect(spot.map((l) => l.approxPlace === true).sort()).toEqual([false, true]);
    expect(new Set(spot.map((l) => `${l.lat},${l.lng}`)).size).toBe(1);
  });

  it("has an exact one about 0.2 km from the chosen one", () => {
    const beside = near(chosen, 0.25);
    expect(beside.map((l) => l.approxPlace)).toEqual([undefined]);
    expect(distanceKm(chosen, beside[0]).toFixed(1)).toBe("0.2");
  });

  it("has another approximate one and at least three exact ones on their own", () => {
    const alone = all.filter((l) => l !== chosen && near(l, 0.25).length === 0);
    expect(alone.filter((l) => l.approxPlace)).toHaveLength(1);
    expect(alone.filter((l) => !l.approxPlace).length).toBeGreaterThanOrEqual(3);
  });

  it.each(nows)("is valid, near the point and all under Today at %s", (now) => expectAllToday(approxListings, now));
});
