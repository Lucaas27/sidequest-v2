import { defaultFilters, type Filters, sampleTowns } from "@app/shared";
import {
  emptyText,
  exploreHeading,
  freePicksText,
  measureFrom,
  resultsTitle,
  showCountText,
  todayLine,
} from "./explore.logic";

const f = (over: Partial<Filters>): Filters => ({ ...defaultFilters, ...over });

test("the heading and section title follow the day chip", () => {
  expect(exploreHeading("today")).toBe("What’s on tonight");
  expect(exploreHeading("tomorrow")).toBe("What’s on tomorrow");
  expect(exploreHeading("weekend")).toBe("What’s on this weekend");
  expect(exploreHeading("mon")).toBe("What’s on Monday");
  expect(exploreHeading("everyWeek")).toBe("What’s on every week");
  expect(resultsTitle("today")).toBe("Tonight near you");
  expect(resultsTitle("weekend")).toBe("This weekend near you");
  expect(resultsTitle("thu")).toBe("Thursday near you");
  expect(resultsTitle("everyWeek")).toBe("Every week near you");
});

test("the date line reads like the mockup, in UK time", () => {
  expect(todayLine("2026-12-18T18:00:00+00:00", 42)).toBe("Friday 18 December · 42 sidequests near you");
  expect(todayLine("2026-12-18T23:30:00-05:00", 1)).toBe("Saturday 19 December · 1 sidequest near you");
});

test("the free picks line", () => {
  expect(freePicksText(2, 3)).toEqual({
    lead: "2 of 3 free picks left today.",
    rest: "A free account shows you everything.",
  });
  expect(freePicksText(0, 6).lead).toBe("No free picks left today.");
});

test("the empty text names the budget and the day", () => {
  expect(emptyText(f({ budget: "under20" }), "Leeds")).toEqual({
    title: "Nothing under £20 tonight",
    body: "Leeds is quiet for that budget. Try a bigger budget, or look at what’s on this weekend.",
    offerWeekend: true,
  });
  expect(emptyText(f({}), "Leeds").title).toBe("Nothing on tonight");
  const weekend = emptyText(f({ day: "weekend", budget: "free" }), "York");
  expect(weekend.title).toBe("Nothing free this weekend");
  expect(weekend.offerWeekend).toBe(false);
  expect(emptyText(f({ day: "tue" }), "Leeds")).toEqual({
    title: "Nothing on Tuesday",
    body: "Leeds is quiet for that day. Try fewer filters, or look at what’s on this weekend.",
    offerWeekend: true,
  });
});

test("the filter sheet button says how many are left", () => {
  expect(showCountText(6)).toBe("Show 6 sidequests");
  expect(showCountText(1)).toBe("Show 1 sidequest");
  expect(showCountText(0)).toBe("Show 0 sidequests");
});

test("distances are from the phone only when it is in the chosen town, otherwise from the town centre", () => {
  const towns = sampleTowns();
  const leeds = towns.find((t) => t.slug === "leeds");
  const london = towns.find((t) => t.slug === "london");
  if (!leeds || !london) throw new Error("sample towns changed");
  const inLeeds = { lat: 53.81, lng: -1.56 };
  expect(measureFrom(leeds, inLeeds, towns)).toEqual(inLeeds);
  expect(measureFrom(london, inLeeds, towns)).toEqual({ lat: london.lat, lng: london.lng });
  expect(measureFrom(leeds, null, towns)).toEqual({ lat: leeds.lat, lng: leeds.lng });
});
