import { describe, expect, it } from "vitest";
import { defaultFilters } from "./filters.ts";
import {
  openedTodayCount,
  parsePhoneState,
  pickTown,
  recordOpened,
  reminderChoices,
  setFamilyFirst,
  setFilters,
  setReminderHours,
  setWeeklyEmail,
  shownTownSlug,
  toggleSaved,
} from "./phone-state.logic.ts";
import { defaultPhoneState, PhoneState } from "./phone-state.ts";
import { sampleNow } from "./sample-listings.ts";
import { ukTowns } from "./towns.ts";

describe("PhoneState", () => {
  it("starts with Leeds, no location, default filters, nothing saved, reminders 2 hours before and the weekly email on", () => {
    const s = defaultPhoneState();
    expect(PhoneState.parse(s)).toEqual(s);
    expect(s).toEqual({
      townSlug: "leeds",
      townPicked: false,
      useLocation: false,
      filters: defaultFilters,
      savedIds: [],
      reminderHours: 2,
      moods: [],
      familyFirst: false,
      weeklyEmail: true,
      openedToday: { date: null, ids: [] },
    });
  });

  it("gives a fresh copy each time, so one change never leaks into the defaults", () => {
    const a = defaultPhoneState();
    a.savedIds.push("x");
    a.filters.moods.push("chilled");
    expect(defaultPhoneState().savedIds).toEqual([]);
    expect(defaultPhoneState().filters.moods).toEqual([]);
  });

  it("fills in missing fields from the defaults, such as reminderHours", () => {
    const { reminderHours: _r, weeklyEmail: _w, ...rest } = defaultPhoneState();
    const s = PhoneState.parse({ ...rest, savedIds: ["a"] });
    expect(s.reminderHours).toBe(2);
    expect(s.weeklyEmail).toBe(true);
    expect(s.savedIds).toEqual(["a"]);
  });

  it("falls back to the defaults for broken stored text", () => {
    for (const raw of [
      null,
      "",
      "{not json",
      "42",
      '"hello"',
      "[]",
      '{"savedIds":"a"}',
      '{"filters":{"day":"someday"}}',
    ]) {
      expect(parsePhoneState(raw), String(raw)).toEqual(defaultPhoneState());
    }
  });

  it("reads back what was stored", () => {
    const s = toggleSaved(defaultPhoneState(), "skiddle-1");
    expect(parsePhoneState(JSON.stringify(s))).toEqual(s);
  });
});

describe("toggleSaved", () => {
  it("saves an item, then unsaves it on a second tap", () => {
    const saved = toggleSaved(defaultPhoneState(), "a");
    expect(saved.savedIds).toEqual(["a"]);
    expect(toggleSaved(saved, "a").savedIds).toEqual([]);
  });

  it("keeps the order things were saved in and never changes the old state", () => {
    const start = defaultPhoneState();
    const s = toggleSaved(toggleSaved(start, "a"), "b");
    expect(s.savedIds).toEqual(["a", "b"]);
    expect(start.savedIds).toEqual([]);
  });
});

describe("setFilters", () => {
  it("replaces the filters and keeps everything else", () => {
    const start = toggleSaved(defaultPhoneState(), "a");
    const filters = { ...defaultFilters, day: "weekend" as const, budget: "free" as const };
    const s = setFilters(start, filters);
    expect(s.filters).toEqual(filters);
    expect(s.savedIds).toEqual(["a"]);
    expect(start.filters).toEqual(defaultFilters);
  });

  it("refuses filters that do not fit the shape", () => {
    expect(() => setFilters(defaultPhoneState(), { ...defaultFilters, maxKm: 3 } as never)).toThrow();
  });
});

describe("recordOpened", () => {
  it("counts each listing once per UK day", () => {
    let s = recordOpened(defaultPhoneState(), "a", sampleNow);
    s = recordOpened(s, "b", sampleNow);
    s = recordOpened(s, "a", sampleNow);
    expect(s.openedToday).toEqual({ date: "2026-12-18", ids: ["a", "b"] });
    expect(openedTodayCount(s, sampleNow)).toBe(2);
  });

  it("starts again on a new UK day, split at midnight UK time", () => {
    const fri = recordOpened(defaultPhoneState(), "a", "2026-12-18T23:59:00+00:00");
    expect(openedTodayCount(fri, "2026-12-19T00:00:00+00:00")).toBe(0);
    const sat = recordOpened(fri, "b", "2026-12-19T00:00:00+00:00");
    expect(sat.openedToday).toEqual({ date: "2026-12-19", ids: ["b"] });
  });

  it("uses UK summer time: 23:30 UTC on 31 July is already 1 August", () => {
    const s = recordOpened(defaultPhoneState(), "a", "2026-07-31T23:30:00Z");
    expect(s.openedToday.date).toBe("2026-08-01");
  });
});

describe("Profile choices", () => {
  it("keeps a reminder choice of 1, 2 or 4 hours and ignores anything else", () => {
    expect(reminderChoices).toEqual([1, 2, 4]);
    expect(setReminderHours(defaultPhoneState(), 4).reminderHours).toBe(4);
    expect(setReminderHours(defaultPhoneState(), 1).reminderHours).toBe(1);
    expect(setReminderHours(defaultPhoneState(), 3).reminderHours).toBe(2);
  });

  it("turns family picks first on in both the filters Explore uses and the kept preference", () => {
    const s = setFamilyFirst(defaultPhoneState(), true);
    expect(s.filters.familyFirst).toBe(true);
    expect(s.familyFirst).toBe(true);
    expect(setFamilyFirst(s, false).filters.familyFirst).toBe(false);
  });
});

describe("setWeeklyEmail", () => {
  it("turns the weekly email off and on again, without changing the old state", () => {
    const start = defaultPhoneState();
    const off = setWeeklyEmail(start, false);
    expect(off.weeklyEmail).toBe(false);
    expect(start.weeklyEmail).toBe(true);
    expect(setWeeklyEmail(off, true).weeklyEmail).toBe(true);
    expect(parsePhoneState(JSON.stringify(off)).weeklyEmail).toBe(false);
  });
});

describe("pickTown", () => {
  it("keeps the town and notes that the person picked it, and the pick reads back", () => {
    const start = defaultPhoneState();
    const picked = pickTown(start, "york");
    expect(picked.townSlug).toBe("york");
    expect(picked.townPicked).toBe(true);
    expect(start.townPicked).toBe(false);
    expect(parsePhoneState(JSON.stringify(picked))).toEqual(picked);
  });

  it("an older stored copy without townPicked reads as not picked", () => {
    const { townPicked: _t, ...older } = defaultPhoneState();
    expect(PhoneState.parse(older).townPicked).toBe(false);
  });
});

describe("shownTownSlug", () => {
  const towns = ukTowns();
  const nearYork = { lat: 53.96, lng: -1.08 };

  it("is London when no town was picked and the phone's location is not known", () => {
    expect(shownTownSlug(defaultPhoneState(), null, towns)).toBe("london");
  });

  it("is the town nearest the phone when no town was picked and location is on", () => {
    expect(shownTownSlug(defaultPhoneState(), nearYork, towns)).toBe("york");
  });

  it("is the picked town, whatever the location", () => {
    const picked = pickTown(defaultPhoneState(), "bristol");
    expect(shownTownSlug(picked, null, towns)).toBe("bristol");
    expect(shownTownSlug(picked, nearYork, towns)).toBe("bristol");
  });
});
