import { describe, expect, it } from "vitest";
import { chooseFilter, clearFilters, filterChoices, hasFiltersOn, locationNote, townChoices } from "./choices.logic.ts";
import { defaultFilters, type Filters } from "./filters.ts";
import { centralLondon } from "./place.logic.ts";
import { sampleTowns } from "./sample-listings.ts";

const f = (over: Partial<Filters> = {}): Filters => ({ ...defaultFilters, moods: [], ...over });

describe("filterChoices", () => {
  it("lists time, budget, mood and distance with the chosen one marked", () => {
    const groups = filterChoices(f({ budget: "under20", maxKm: 10, moods: ["chilled"] }));
    expect(groups.map((g) => [g.key, g.title, g.multi])).toEqual([
      ["time", "Time", false],
      ["budget", "Budget", false],
      ["mood", "Mood", true],
      ["distance", "Distance", false],
    ]);
    const labels = (key: string) => groups.find((g) => g.key === key)?.options.map((o) => o.label);
    expect(labels("time")).toEqual(["Any time", "A couple of hours", "An evening", "A whole day"]);
    expect(labels("budget")).toEqual(["Any budget", "Free", "Under £10", "Under £20", "Under £50"]);
    expect(labels("mood")).toEqual([
      "Chilled",
      "Lively",
      "Outdoorsy",
      "Something new",
      "Family fun",
      "Cultured",
      "Food & drink",
    ]);
    expect(labels("distance")).toEqual(["Any distance", "Within 2 km", "Within 5 km", "Within 10 km", "Within 25 km"]);
    const selected = groups.flatMap((g) => g.options.filter((o) => o.selected).map((o) => o.label));
    expect(selected).toEqual(["Any time", "Under £20", "Chilled", "Within 10 km"]);
  });
});

describe("chooseFilter", () => {
  it("sets time, budget and distance to the one chosen", () => {
    expect(chooseFilter(f(), "budget", "under20").budget).toBe("under20");
    expect(chooseFilter(f(), "time", "evening").time).toBe("evening");
    expect(chooseFilter(f(), "distance", "10").maxKm).toBe(10);
    expect(chooseFilter(f({ maxKm: 10 }), "distance", "any").maxKm).toBe("any");
  });

  it("turns moods on and off, keeping the others", () => {
    const one = chooseFilter(f(), "mood", "chilled");
    const two = chooseFilter(one, "mood", "outdoorsy");
    expect(two.moods).toEqual(["chilled", "outdoorsy"]);
    expect(chooseFilter(two, "mood", "chilled").moods).toEqual(["outdoorsy"]);
  });

  it("leaves the day and family order alone, and ignores unknown values", () => {
    const start = f({ day: "weekend", familyFirst: true });
    expect(chooseFilter(start, "budget", "free")).toMatchObject({ day: "weekend", familyFirst: true });
    expect(chooseFilter(start, "budget", "cheap")).toEqual(start);
    expect(chooseFilter(start, "mood", "grumpy")).toEqual(start);
  });
});

describe("townChoices", () => {
  it("puts London first when location is off, and marks the chosen town", () => {
    const rows = townChoices(sampleTowns(), null, "leeds");
    expect(rows[0]).toMatchObject({ slug: "london", name: "London", selected: false, detail: null });
    expect(rows.find((r) => r.slug === "leeds")?.selected).toBe(true);
    expect(rows.filter((r) => r.selected)).toHaveLength(1);
  });

  it("puts the nearest town first, with how far it is, when location is on", () => {
    const nearLeeds = { lat: 53.8, lng: -1.55 };
    const rows = townChoices(sampleTowns(), nearLeeds, "london");
    expect(rows.map((r) => r.slug).slice(0, 2)).toEqual(["leeds", "manchester"]);
    expect(rows[0]?.detail).toBe("0.1 km away");
    expect(townChoices(sampleTowns(), centralLondon, "london")[0]?.slug).toBe("london");
  });
});

describe("locationNote", () => {
  it("says what the town list is measured from", () => {
    expect(locationNote("off")).toBe("If it’s off, we show London");
    expect(locationNote("finding")).toBe("Finding where you are…");
    expect(locationNote("on")).toBe("Nearest towns to you first");
    expect(locationNote("denied")).toBe("Location isn’t allowed, so we show London. You can allow it in Settings.");
    expect(locationNote("failed")).toBe("We couldn’t find where you are, so we show London.");
  });
});

describe("clearFilters", () => {
  it("resets time, budget, moods and distance, and keeps the day and family picks first", () => {
    const on = f({
      day: "weekend",
      time: "evening",
      budget: "free",
      moods: ["chilled", "lively"],
      maxKm: 5,
      familyFirst: true,
    });
    expect(clearFilters(on)).toEqual({
      day: "weekend",
      time: "any",
      budget: "any",
      moods: [],
      maxKm: "any",
      familyFirst: true,
    });
  });

  it("leaves the filters it was given unchanged", () => {
    const on = f({ budget: "free", moods: ["chilled"] });
    clearFilters(on);
    expect(on).toMatchObject({ budget: "free", moods: ["chilled"] });
  });
});

describe("hasFiltersOn", () => {
  it("is false with nothing chosen, whatever the day and family order", () => {
    expect(hasFiltersOn(f())).toBe(false);
    expect(hasFiltersOn(f({ day: "weekend", familyFirst: true }))).toBe(false);
  });

  it("is true when any of time, budget, moods or distance is chosen", () => {
    expect(hasFiltersOn(f({ time: "evening" }))).toBe(true);
    expect(hasFiltersOn(f({ budget: "free" }))).toBe(true);
    expect(hasFiltersOn(f({ moods: ["chilled"] }))).toBe(true);
    expect(hasFiltersOn(f({ maxKm: 10 }))).toBe(true);
  });

  it("is false again after clearing", () => {
    expect(hasFiltersOn(clearFilters(f({ budget: "free", maxKm: 2, familyFirst: true })))).toBe(false);
  });
});
