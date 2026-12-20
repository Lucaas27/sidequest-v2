import { describe, expect, it } from "vitest";
import { DayChip, defaultFilters, Filters } from "./filters.ts";

describe("Filters", () => {
  it("accepts the choices from the Explore filter pills", () => {
    const f = Filters.parse({
      day: "weekend",
      time: "evening",
      budget: "under20",
      moods: ["chilled", "outdoorsy"],
      maxKm: 10,
      familyFirst: true,
    });
    expect(f.maxKm).toBe(10);
  });

  it("allows 'any' distance and every time and budget choice", () => {
    for (const time of ["any", "coupleOfHours", "evening", "wholeDay"]) {
      for (const budget of ["any", "free", "under10", "under20", "under50"]) {
        expect(Filters.safeParse({ ...defaultFilters, time, budget, maxKm: "any" }).success).toBe(true);
      }
    }
  });

  it("refuses distances that are not offered and moods that repeat", () => {
    expect(Filters.safeParse({ ...defaultFilters, maxKm: 7 }).success).toBe(false);
    expect(Filters.safeParse({ ...defaultFilters, moods: ["lively", "lively"] }).success).toBe(false);
    expect(Filters.safeParse({ ...defaultFilters, budget: "under5" }).success).toBe(false);
  });

  it("has day chips for today, tomorrow, the weekend, each weekday and every week", () => {
    for (const chip of ["today", "tomorrow", "weekend", "mon", "sun", "everyWeek"]) {
      expect(DayChip.safeParse(chip).success, chip).toBe(true);
    }
    expect(DayChip.safeParse("nextMonth").success).toBe(false);
  });

  it("starts on Today with nothing narrowed", () => {
    expect(Filters.parse(defaultFilters)).toEqual({
      day: "today",
      time: "any",
      budget: "any",
      moods: [],
      maxKm: "any",
      familyFirst: false,
    });
  });
});
