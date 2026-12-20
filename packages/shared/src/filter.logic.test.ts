import { describe, expect, it } from "vitest";
import { applyFilters, filterSummary } from "./filter.logic.ts";
import { defaultFilters, type Filters } from "./filters.ts";
import type { Listing } from "./listing.ts";
import { distanceKm } from "./place.logic.ts";
import { sampleListings, sampleNow, sampleTowns } from "./sample-listings.ts";

const now = sampleNow;
const leeds = sampleTowns().find((t) => t.slug === "leeds") as { lat: number; lng: number };
const base = sampleListings()[0] as Listing;
const at = (start: string, end: string | null, extra: Partial<Listing> = {}): Listing => ({
  ...base,
  id: `${start}-${end}`,
  lat: leeds.lat,
  lng: leeds.lng,
  start,
  end,
  dateConfirmed: true,
  recurring: null,
  ...extra,
});
const f = (over: Partial<Filters>): Filters => ({ ...defaultFilters, ...over });

describe("applyFilters", () => {
  it("Under £20 leaves out dearer listings", () => {
    const cheap = at("2026-12-18T19:00:00+00:00", null, { priceGBP: 19.5 });
    const dear = at("2026-12-18T19:30:00+00:00", null, { priceGBP: 25 });
    const twenty = at("2026-12-18T20:00:00+00:00", null, { priceGBP: 20 });
    expect(applyFilters([cheap, dear, twenty], f({ budget: "under20" }), leeds, now)).toEqual([cheap]);
  });

  it("Free keeps only free listings", () => {
    const free = at("2026-12-18T19:00:00+00:00", null, { priceGBP: 0 });
    const paid = at("2026-12-18T19:30:00+00:00", null, { priceGBP: 3 });
    expect(applyFilters([free, paid], f({ budget: "free" }), leeds, now)).toEqual([free]);
  });

  it("Within 10 km leaves out farther listings", () => {
    const near = at("2026-12-18T19:00:00+00:00", null, { lat: leeds.lat + 0.05 });
    const far = at("2026-12-18T19:30:00+00:00", null, { lat: leeds.lat + 0.2 });
    expect(distanceKm(leeds, near)).toBeLessThan(10);
    expect(distanceKm(leeds, far)).toBeGreaterThan(10);
    expect(applyFilters([near, far], f({ maxKm: 10 }), leeds, now)).toEqual([near]);
  });

  it("on the sample data, Under £20 and Within 10 km keep nothing dearer or farther", () => {
    const kept = applyFilters(sampleListings(), f({ budget: "under20", maxKm: 10 }), leeds, now);
    expect(kept.length).toBeGreaterThan(0);
    for (const l of kept) {
      expect(l.priceGBP, l.title).toBeLessThan(20);
      expect(distanceKm(leeds, l), l.title).toBeLessThanOrEqual(10);
    }
    const all = applyFilters(sampleListings(), defaultFilters, leeds, now);
    expect(all.length).toBeGreaterThan(kept.length);
  });

  it("keeps listings that share any chosen mood", () => {
    const chilled = at("2026-12-18T19:00:00+00:00", null, { moods: ["chilled"] });
    const lively = at("2026-12-18T19:30:00+00:00", null, { moods: ["lively"] });
    const outdoorsy = at("2026-12-18T20:00:00+00:00", null, { moods: ["outdoorsy", "familyFun"] });
    expect(applyFilters([chilled, lively, outdoorsy], f({ moods: ["chilled", "outdoorsy"] }), leeds, now)).toEqual([
      chilled,
      outdoorsy,
    ]);
  });

  it("keeps the chosen day only, and never undated listings", () => {
    const tonight = at("2026-12-18T19:00:00+00:00", null);
    const saturday = at("2026-12-19T11:00:00+00:00", null);
    const undated = { ...tonight, id: "u", start: null, end: null, dateConfirmed: false };
    expect(applyFilters([tonight, saturday, undated], defaultFilters, leeds, now)).toEqual([tonight]);
    expect(applyFilters([tonight, saturday, undated], f({ day: "weekend" }), leeds, now)).toEqual([saturday]);
  });

  it("time: a couple of hours keeps things of 3 hours or less", () => {
    const short = at("2026-12-18T19:00:00+00:00", "2026-12-18T21:00:00+00:00");
    const long = at("2026-12-18T10:00:00+00:00", "2026-12-18T22:00:00+00:00");
    expect(applyFilters([short, long], f({ time: "coupleOfHours" }), leeds, now)).toEqual([short]);
  });

  it("time: an evening keeps things on from 17:00 UK time", () => {
    const evening = at("2026-12-18T19:00:00+00:00", "2026-12-18T21:00:00+00:00");
    const rink = at("2026-12-18T10:00:00+00:00", "2026-12-18T22:00:00+00:00");
    const morning = at("2026-12-19T10:00:00+00:00", "2026-12-19T12:00:00+00:00");
    const summer = at("2026-07-31T17:30:00+01:00", null);
    const summerAfternoon = at("2026-07-31T16:30:00+01:00", "2026-07-31T16:59:00+01:00");
    const choice = f({ day: "weekend", time: "evening" });
    expect(applyFilters([morning], choice, leeds, now)).toEqual([]);
    expect(applyFilters([evening, rink], f({ time: "evening" }), leeds, now)).toEqual([rink, evening]);
    expect(applyFilters([summer, summerAfternoon], f({ time: "evening" }), leeds, "2026-07-31T12:00:00+01:00")).toEqual(
      [summer],
    );
  });

  it("time: a whole day keeps things of 5 hours or more", () => {
    const short = at("2026-12-18T19:00:00+00:00", "2026-12-18T21:00:00+00:00");
    const long = at("2026-12-18T10:00:00+00:00", "2026-12-18T22:00:00+00:00");
    expect(applyFilters([short, long], f({ time: "wholeDay" }), leeds, now)).toEqual([long]);
  });

  it("returns results sorted by start time, then distance", () => {
    const later = at("2026-12-18T21:00:00+00:00", null);
    const sooner = at("2026-12-18T19:00:00+00:00", null);
    expect(applyFilters([later, sooner], defaultFilters, leeds, now)).toEqual([sooner, later]);
  });
});

describe("filterSummary", () => {
  it("reads like the Explore mockup pills", () => {
    const s = filterSummary(f({ budget: "under20", maxKm: 10 }));
    expect(s.time).toEqual({ text: "Any time", on: false });
    expect(s.budget).toEqual({ text: "Under £20", on: true });
    expect(s.mood).toEqual({ text: "Mood", on: false });
    expect(s.distance).toEqual({ text: "Within 10 km", on: true });
  });

  it("names every choice", () => {
    expect(filterSummary(f({ time: "coupleOfHours" })).time.text).toBe("A couple of hours");
    expect(filterSummary(f({ time: "evening" })).time.text).toBe("An evening");
    expect(filterSummary(f({ time: "wholeDay" })).time.text).toBe("A whole day");
    expect(filterSummary(f({ budget: "free" })).budget.text).toBe("Free");
    expect(filterSummary(f({ budget: "under10" })).budget.text).toBe("Under £10");
    expect(filterSummary(f({ budget: "under50" })).budget.text).toBe("Under £50");
    expect(filterSummary(f({})).budget).toEqual({ text: "Any budget", on: false });
    expect(filterSummary(f({})).distance).toEqual({ text: "Any distance", on: false });
    expect(filterSummary(f({ maxKm: 2 })).distance.text).toBe("Within 2 km");
  });

  it("names the moods chosen, as Profile does", () => {
    expect(filterSummary(f({ moods: ["chilled"] })).mood).toEqual({ text: "Chilled", on: true });
    expect(filterSummary(f({ moods: ["chilled", "outdoorsy"] })).mood.text).toBe("Chilled, Outdoorsy");
    expect(filterSummary(f({ moods: ["somethingNew", "familyFun", "cultured"] })).mood.text).toBe("Something new +2");
  });
});
