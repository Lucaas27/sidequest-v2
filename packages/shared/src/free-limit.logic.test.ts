import { describe, expect, it } from "vitest";
import { canOpen, dailyFreePicks, freePicksLeft } from "./free-limit.logic.ts";
import { recordOpened } from "./phone-state.logic.ts";
import { defaultPhoneState } from "./phone-state.ts";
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

describe("canOpen", () => {
  const saturday = "2026-12-19T09:00:00+00:00";
  const opened = (ids: string[], now: string) =>
    ids.reduce((state, id) => recordOpened(state, id, now), defaultPhoneState());

  it("opens 3 new ones on a weekday, and not the 4th", () => {
    expect(canOpen(opened(["a", "b"], sampleNow), "c", false, sampleNow)).toBe(true);
    expect(canOpen(opened(["a", "b", "c"], sampleNow), "d", false, sampleNow)).toBe(false);
  });

  it("opens 6 new ones on a Saturday, and not the 7th", () => {
    expect(canOpen(opened(["a", "b", "c", "d", "e"], saturday), "f", false, saturday)).toBe(true);
    expect(canOpen(opened(["a", "b", "c", "d", "e", "f"], saturday), "g", false, saturday)).toBe(false);
  });

  it("opens one already seen today, or saved, with no picks left", () => {
    const state = { ...opened(["a", "b", "c"], sampleNow), savedIds: ["d"] };
    expect(canOpen(state, "a", false, sampleNow)).toBe(true);
    expect(canOpen(state, "d", false, sampleNow)).toBe(true);
    expect(canOpen(state, "e", false, sampleNow)).toBe(false);
  });

  it("opens everything when signed in", () => {
    expect(canOpen(opened(["a", "b", "c"], sampleNow), "d", true, sampleNow)).toBe(true);
  });

  it("starts again at midnight UK time, when yesterday's pages count as new", () => {
    const monday = "2026-12-21T23:59:00+00:00";
    const tuesday = "2026-12-22T00:00:00+00:00";
    const state = opened(["a", "b", "c"], monday);
    expect(canOpen(state, "d", false, monday)).toBe(false);
    expect(canOpen(state, "d", false, tuesday)).toBe(true);
    const full = ["x", "y", "z"].reduce((s, id) => recordOpened(s, id, tuesday), state);
    expect(canOpen(full, "a", false, tuesday)).toBe(false);
  });
});
