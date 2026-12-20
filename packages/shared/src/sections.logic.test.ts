import { describe, expect, it } from "vitest";
import { applyFilters } from "./filter.logic.ts";
import { defaultFilters, type Filters } from "./filters.ts";
import type { Listing } from "./listing.ts";
import { sortListings } from "./order.logic.ts";
import { sampleListings, sampleNow, sampleTowns } from "./sample-listings.ts";
import { exploreSections } from "./sections.logic.ts";

const now = sampleNow;
const leeds = sampleTowns().find((t) => t.slug === "leeds") as { lat: number; lng: number };
const listings = sampleListings();
const f = (over: Partial<Filters>): Filters => ({ ...defaultFilters, ...over });
const titles = (ls: Listing[]) => ls.map((l) => l.title);

describe("exploreSections", () => {
  it("fills the sections of the Explore mockup for Leeds on the sample Friday", () => {
    const s = exploreSections(listings, f({ budget: "under20", maxKm: 10 }), leeds, now);
    expect(titles(s.newThisWeek)).toEqual(
      expect.arrayContaining([
        "Late opening: winter print fair",
        "Ice rink in Millennium Square",
        "Kids science Saturday: space",
        "Fresh Faces comedy night",
      ]),
    );
    expect(titles(s.results)).toEqual(
      expect.arrayContaining([
        "Christmas Night Market and Live Folk",
        "Ghosts of Old Leeds lantern walk",
        "Late jazz at the Cellar Room",
      ]),
    );
    expect(titles(s.datesNotConfirmed)).toEqual(
      expect.arrayContaining(["Kirkstall Abbey winter light trail", "Riverside street food weekend"]),
    );
  });

  it("New this week holds only listings added in the 7 days before now", () => {
    const s = exploreSections(listings, defaultFilters, leeds, now);
    const weekAgo = Date.parse(now) - 7 * 86_400_000;
    expect(s.newThisWeek.length).toBeGreaterThan(0);
    for (const l of s.newThisWeek) {
      expect(Date.parse(l.addedAt), l.title).toBeGreaterThanOrEqual(weekAgo);
      expect(Date.parse(l.addedAt), l.title).toBeLessThanOrEqual(Date.parse(now));
    }
    const notNew = listings.filter((l) => Date.parse(l.addedAt) < weekAgo);
    for (const l of notNew) expect(titles(s.newThisWeek)).not.toContain(l.title);
  });

  it("results are the filtered day, in sortListings order, and the count matches them", () => {
    const filters = f({ maxKm: 25 });
    const s = exploreSections(listings, filters, leeds, now);
    expect(s.results).toEqual(sortListings(applyFilters(listings, filters, leeds, now), leeds));
    expect(s.count).toBe(s.results.length);
  });

  it("puts listings without a confirmed date only under Dates not confirmed", () => {
    for (const day of ["today", "tomorrow", "weekend", "mon", "tue", "everyWeek"] as const) {
      const s = exploreSections(listings, f({ day }), leeds, now);
      expect(
        s.results.every((l) => l.dateConfirmed),
        day,
      ).toBe(true);
      expect(
        s.newThisWeek.every((l) => l.dateConfirmed),
        day,
      ).toBe(true);
      expect(s.datesNotConfirmed.length, day).toBeGreaterThan(0);
      expect(
        s.datesNotConfirmed.every((l) => !l.dateConfirmed),
        day,
      ).toBe(true);
    }
  });

  it("Dates not confirmed still follows budget and distance, nearest first", () => {
    const s = exploreSections(listings, f({ maxKm: 10 }), leeds, now);
    expect(titles(s.datesNotConfirmed)).toEqual([
      "Riverside street food weekend",
      "Kirkstall Abbey winter light trail",
      "Roundhay Park open-air cinema",
    ]);
    const cheap = exploreSections(listings, f({ maxKm: 10, budget: "free" }), leeds, now);
    expect(titles(cheap.datesNotConfirmed)).not.toContain("Roundhay Park open-air cinema");
  });

  it("puts family listings first when Show family picks first is on, keeping the order otherwise", () => {
    const off = exploreSections(listings, f({ day: "weekend", maxKm: 25 }), leeds, now).results;
    const on = exploreSections(listings, f({ day: "weekend", maxKm: 25, familyFirst: true }), leeds, now).results;
    const isFamily = (l: Listing) => l.labels.includes("family");
    expect(off.some(isFamily) && off.some((l) => !isFamily(l))).toBe(true);
    expect(on).toEqual([...off.filter(isFamily), ...off.filter((l) => !isFamily(l))]);
  });
});
