import { describe, expect, it } from "vitest";
import { dayChips, matchesDay } from "./days.logic.ts";
import type { Listing } from "./listing.ts";
import { sampleListings, sampleNow } from "./sample-listings.ts";

// Friday 18 December 2026, 18:00 UK time.
const friday = sampleNow;
const base = sampleListings()[0] as Listing;
const once = (start: string, end: string | null = null): Listing => ({
  ...base,
  start,
  end,
  dateConfirmed: true,
  recurring: null,
});
const undated: Listing = {
  ...base,
  start: null,
  end: null,
  dateConfirmed: false,
  recurring: null,
  forecast: undefined,
};
const weeklyTue: Listing = {
  ...base,
  start: "2026-12-22T20:00:00+00:00",
  end: "2026-12-22T22:00:00+00:00",
  dateConfirmed: true,
  recurring: { every: "week", day: "tue", time: "20:00" },
};

describe("dayChips", () => {
  it("gives the chips of the Explore mockup on a Friday", () => {
    expect(dayChips(friday).map((c) => c.label)).toEqual([
      "Today",
      "Tomorrow",
      "This weekend",
      "Mon",
      "Tue",
      "Wed",
      "Thu",
      "Every week",
    ]);
    expect(dayChips(friday).map((c) => c.chip)).toEqual([
      "today",
      "tomorrow",
      "weekend",
      "mon",
      "tue",
      "wed",
      "thu",
      "everyWeek",
    ]);
  });

  it("names Monday to Friday after the weekend on a Saturday", () => {
    expect(dayChips("2026-12-19T10:00:00+00:00").map((c) => c.label)).toEqual([
      "Today",
      "Tomorrow",
      "This weekend",
      "Mon",
      "Tue",
      "Wed",
      "Thu",
      "Fri",
      "Every week",
    ]);
  });

  it("skips tomorrow and the weekend days on a Monday", () => {
    expect(dayChips("2026-12-21T09:00:00+00:00").map((c) => c.label)).toEqual([
      "Today",
      "Tomorrow",
      "This weekend",
      "Wed",
      "Thu",
      "Fri",
      "Every week",
    ]);
  });

  it("uses the UK day, not the UTC day, in summer time", () => {
    // 00:30 on Saturday 1 August in the UK is still Friday 31 July in UTC.
    expect(dayChips("2026-08-01T00:30:00+01:00").map((c) => c.label)).toContain("Fri");
    expect(dayChips("2026-08-01T00:30:00+01:00").map((c) => c.label)).not.toContain("Sat");
  });
});

describe("matchesDay", () => {
  it("puts tonight's listings under Today and not under Tomorrow", () => {
    const tonight = once("2026-12-18T19:30:00+00:00", "2026-12-18T21:00:00+00:00");
    expect(matchesDay(tonight, "today", friday)).toBe(true);
    expect(matchesDay(tonight, "tomorrow", friday)).toBe(false);
    expect(matchesDay(tonight, "weekend", friday)).toBe(false);
  });

  it("keeps something on now under Today but drops what has already ended", () => {
    expect(matchesDay(once("2026-12-18T10:00:00+00:00", "2026-12-18T22:00:00+00:00"), "today", friday)).toBe(true);
    expect(matchesDay(once("2026-12-18T10:00:00+00:00", "2026-12-18T12:00:00+00:00"), "today", friday)).toBe(false);
  });

  it("counts Saturday and Sunday as This weekend on a Friday", () => {
    expect(matchesDay(once("2026-12-19T11:00:00+00:00"), "weekend", friday)).toBe(true);
    expect(matchesDay(once("2026-12-20T23:30:00+00:00"), "weekend", friday)).toBe(true);
    expect(matchesDay(once("2026-12-21T00:30:00+00:00"), "weekend", friday)).toBe(false);
  });

  it("matches a weekday chip to the coming day of that name", () => {
    expect(matchesDay(once("2026-12-21T19:00:00+00:00"), "mon", friday)).toBe(true);
    expect(matchesDay(once("2026-12-28T19:00:00+00:00"), "mon", friday)).toBe(false);
  });

  it("uses UK days: 23:30 UK time on a summer Sunday is Sunday", () => {
    expect(matchesDay(once("2026-08-02T23:30:00+01:00"), "sun", "2026-07-31T12:00:00+01:00")).toBe(true);
    expect(matchesDay(once("2026-08-03T00:30:00+01:00"), "sun", "2026-07-31T12:00:00+01:00")).toBe(false);
  });

  it("matches a listing that runs over several days on each of them", () => {
    const fair = once("2026-12-17T10:00:00+00:00", "2026-12-20T17:00:00+00:00");
    expect(matchesDay(fair, "today", friday)).toBe(true);
    expect(matchesDay(fair, "weekend", friday)).toBe(true);
    expect(matchesDay(fair, "mon", friday)).toBe(false);
  });

  it("does not count a listing that ends at midnight on the next day", () => {
    expect(matchesDay(once("2026-12-18T20:00:00+00:00", "2026-12-19T00:00:00+00:00"), "tomorrow", friday)).toBe(false);
  });

  it("counts the small hours after midnight as the night before", () => {
    const disco = once("2026-12-18T22:00:00+00:00", "2026-12-19T02:00:00+00:00");
    expect(matchesDay(disco, "today", friday)).toBe(true);
    expect(matchesDay(disco, "tomorrow", friday)).toBe(false);
    expect(matchesDay(disco, "weekend", friday)).toBe(false);
    // Still under Today while it is on after midnight.
    expect(matchesDay(disco, "today", "2026-12-19T00:30:00+00:00")).toBe(true);
    // Something that starts after midnight belongs to its own day.
    expect(matchesDay(once("2026-12-19T01:00:00+00:00", "2026-12-19T03:00:00+00:00"), "tomorrow", friday)).toBe(true);
    expect(matchesDay(once("2026-12-19T01:00:00+00:00", "2026-12-19T03:00:00+00:00"), "today", friday)).toBe(false);
    // Running on to 07:00 does count the next day.
    expect(matchesDay(once("2026-12-18T22:00:00+00:00", "2026-12-19T07:00:00+00:00"), "tomorrow", friday)).toBe(true);
  });

  it("matches weekly listings on their weekday and Every week", () => {
    expect(matchesDay(weeklyTue, "tue", friday)).toBe(true);
    expect(matchesDay(weeklyTue, "everyWeek", friday)).toBe(true);
    expect(matchesDay(weeklyTue, "today", friday)).toBe(false);
    expect(matchesDay(weeklyTue, "weekend", friday)).toBe(false);
    expect(matchesDay(weeklyTue, "today", "2026-12-29T09:00:00+00:00")).toBe(true);
  });

  it("keeps one-off listings out of Every week", () => {
    expect(matchesDay(once("2026-12-18T19:30:00+00:00"), "everyWeek", friday)).toBe(false);
  });

  it("never puts a listing without a confirmed date under a day", () => {
    for (const chip of dayChips(friday)) expect(matchesDay(undated, chip.chip, friday), chip.chip).toBe(false);
  });

  it("on the sample Friday, This weekend holds only Saturday and Sunday listings", () => {
    const weekend = sampleListings().filter((l) => matchesDay(l, "weekend", friday));
    expect(weekend.length).toBeGreaterThan(0);
    const ukDay = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", weekday: "short" });
    for (const l of weekend) {
      const days = l.recurring ? [l.recurring.day] : [ukDay.format(new Date(l.start as string)).toLowerCase()];
      for (const d of days) expect(["sat", "sun"], l.title).toContain(d);
    }
  });
});
