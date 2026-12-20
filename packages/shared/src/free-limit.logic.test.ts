import { describe, expect, it } from "vitest";
import { dailyFreePicks, freePicksLeft } from "./free-limit.logic.ts";
import { sampleNow } from "./sample-listings.ts";

describe("free picks", () => {
  it("gives 3 a day on a weekday, as on the Explore mockup", () => {
    expect(dailyFreePicks(sampleNow)).toBe(3);
    expect(freePicksLeft(1, sampleNow)).toBe(2);
  });

  it("starts at 6 on a Saturday and a Sunday", () => {
    expect(freePicksLeft(0, "2026-12-19T09:00:00+00:00")).toBe(6);
    expect(freePicksLeft(0, "2026-12-20T09:00:00+00:00")).toBe(6);
  });

  it("splits days at midnight UK time, also in summer time", () => {
    expect(dailyFreePicks("2026-12-18T23:59:00+00:00")).toBe(3);
    expect(dailyFreePicks("2026-12-19T00:00:00+00:00")).toBe(6);
    // 23:30 UTC on Friday 31 July is 00:30 on Saturday in the UK.
    expect(dailyFreePicks("2026-07-31T23:30:00Z")).toBe(6);
    // 23:30 UTC on Sunday 2 August is already Monday in the UK.
    expect(dailyFreePicks("2026-08-02T23:30:00Z")).toBe(3);
  });

  it("never goes below zero", () => {
    expect(freePicksLeft(5, sampleNow)).toBe(0);
  });
});
