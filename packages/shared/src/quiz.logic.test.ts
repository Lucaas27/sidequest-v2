import { describe, expect, it } from "vitest";
import { applyFilters } from "./filter.logic.ts";
import { defaultFilters, type Filters } from "./filters.ts";
import { Mood } from "./listing.ts";
import {
  answersFrom,
  chooseAnswer,
  filtersFromAnswers,
  matchCount,
  matchesText,
  noMatchesText,
  pickedAnswers,
  progressText,
  type QuizAnswers,
  quizQuestions,
} from "./quiz.logic.ts";
import { sampleListings, sampleNow, sampleTowns } from "./sample-listings.ts";

const now = sampleNow;
const leeds = sampleTowns().find((t) => t.slug === "leeds") as { lat: number; lng: number };
const listings = sampleListings();
const f = (over: Partial<Filters>): Filters => ({ ...defaultFilters, ...over });
const a = (over: Partial<QuizAnswers>): QuizAnswers => ({ time: "any", moods: [], budget: "any", ...over });

describe("quizQuestions", () => {
  it("asks about time, then mood, then budget", () => {
    const qs = quizQuestions();
    expect(qs.map((q) => q.key)).toEqual(["time", "mood", "budget"]);
    expect(qs.map((q) => q.multi)).toEqual([false, true, false]);
  });

  it("draws question 2 as in design/quiz.html: seven moods with their sublines, ending with Food & drink", () => {
    const mood = quizQuestions()[1];
    expect(mood?.title).toBe("What’s the mood?");
    expect(mood?.hint).toBe("Pick one or two.");
    expect(mood?.options.map((o) => [o.value, o.title, o.subline])).toEqual([
      ["chilled", "Chilled", "Low-key, a drink, good music"],
      ["lively", "Lively", "Crowds, dancing, a big night"],
      ["outdoorsy", "Outdoorsy", "Fresh air, walks, markets"],
      ["somethingNew", "Something new", "A class, a tour, a first time"],
      ["familyFun", "Family fun", "Sidequests the kids will love too"],
      ["cultured", "Cultured", "Theatre, galleries, talks"],
      ["foodDrink", "Food & drink", "Street food, tastings, a good meal"],
    ]);
    expect(mood?.options.map((o) => o.value)).toEqual(Mood.options);
  });

  it("offers every time and budget choice, using the filter pill names", () => {
    const [time, , budget] = quizQuestions();
    expect(time?.title).toBe("How much time have you got?");
    expect(time?.options.map((o) => [o.value, o.title])).toEqual([
      ["coupleOfHours", "A couple of hours"],
      ["evening", "An evening"],
      ["wholeDay", "A whole day"],
      ["any", "Any time"],
    ]);
    expect(budget?.title).toBe("What’s the budget?");
    expect(budget?.options.map((o) => [o.value, o.title])).toEqual([
      ["free", "Free"],
      ["under10", "Under £10"],
      ["under20", "Under £20"],
      ["under50", "Under £50"],
      ["any", "Any budget"],
    ]);
    for (const q of quizQuestions()) for (const o of q.options) expect(o.subline.length).toBeGreaterThan(0);
  });
});

describe("answersFrom", () => {
  it("starts from the filters already set, keeping at most two moods", () => {
    expect(answersFrom(f({ time: "evening", budget: "free", moods: ["lively", "cultured", "chilled"] }))).toEqual({
      time: "evening",
      moods: ["lively", "cultured"],
      budget: "free",
    });
  });
});

describe("chooseAnswer", () => {
  it("takes the one tapped for time and budget", () => {
    expect(chooseAnswer(a({}), "time", "evening").time).toBe("evening");
    expect(chooseAnswer(a({}), "budget", "under10").budget).toBe("under10");
  });

  it("turns a mood on and off, and a third mood replaces the first one picked", () => {
    let ans = chooseAnswer(a({}), "mood", "chilled");
    ans = chooseAnswer(ans, "mood", "outdoorsy");
    expect(ans.moods).toEqual(["chilled", "outdoorsy"]);
    expect(chooseAnswer(ans, "mood", "lively").moods).toEqual(["outdoorsy", "lively"]);
    expect(chooseAnswer(ans, "mood", "chilled").moods).toEqual(["outdoorsy"]);
  });

  it("ignores values it does not know", () => {
    const ans = a({ time: "evening" });
    expect(chooseAnswer(ans, "time", "forever")).toBe(ans);
    expect(chooseAnswer(ans, "mood", "grumpy")).toBe(ans);
  });
});

describe("filtersFromAnswers", () => {
  it("sets time, moods and budget and keeps the day, distance and family order", () => {
    const current = f({ day: "weekend", maxKm: 5, familyFirst: true, time: "wholeDay" });
    expect(filtersFromAnswers(a({ time: "evening", moods: ["chilled"], budget: "under20" }), current)).toEqual({
      day: "weekend",
      time: "evening",
      budget: "under20",
      moods: ["chilled"],
      maxKm: 5,
      familyFirst: true,
    });
  });
});

describe("matchCount", () => {
  it("finds Food & drink matches in Leeds at any time and any budget", () => {
    expect(matchCount(listings, a({ moods: ["foodDrink"] }), defaultFilters, leeds, now)).toBeGreaterThan(0);
  });

  it("counts what Explore would show with those answers", () => {
    const current = f({});
    const ans = a({ time: "evening", moods: ["chilled", "outdoorsy"] });
    expect(matchCount(listings, ans, current, leeds, now)).toBe(
      applyFilters(listings, filtersFromAnswers(ans, current), leeds, now).length,
    );
  });

  it("goes down as answers narrow it", () => {
    const current = f({});
    const all = matchCount(listings, a({}), current, leeds, now);
    const lively = matchCount(listings, a({ moods: ["lively"] }), current, leeds, now);
    const livelyFree = matchCount(listings, a({ moods: ["lively"], budget: "free" }), current, leeds, now);
    expect(all).toBeGreaterThan(lively);
    expect(lively).toBeGreaterThan(livelyFree);
  });
});

describe("words", () => {
  it("shows which question this is", () => {
    expect(progressText(1)).toBe("Question 2 of 3");
  });

  it("says how many match so far for the chosen day", () => {
    expect(matchesText(14, "today", a({}), now)).toEqual({ count: "14 matches", rest: "so far tonight" });
    expect(matchesText(1, "today", a({}), "2026-12-18T10:00:00+00:00")).toEqual({
      count: "1 match",
      rest: "so far today",
    });
    expect(matchesText(1, "today", a({ time: "evening" }), "2026-12-18T10:00:00+00:00").rest).toBe("so far tonight");
    expect(matchesText(3, "tomorrow", a({}), now).rest).toBe("so far tomorrow");
    expect(matchesText(3, "weekend", a({}), now).rest).toBe("so far this weekend");
    expect(matchesText(3, "sat", a({}), now).rest).toBe("so far on Saturday");
    expect(matchesText(3, "everyWeek", a({}), now).rest).toBe("so far every week");
  });

  it("explains no matches as in design/quiz-empty.html", () => {
    expect(noMatchesText(a({ moods: ["chilled", "outdoorsy"] }), "today", now)).toEqual({
      title: "No matches for that mix",
      body: "Nothing chilled and outdoorsy is on tonight. Try another mood or look at the weekend.",
      seeAll: "See everything tonight",
    });
    expect(noMatchesText(a({ budget: "free" }), "weekend", now)).toEqual({
      title: "No matches for that mix",
      body: "Nothing fits those answers this weekend. Try another mood or budget.",
      seeAll: "See everything this weekend",
    });
  });

  it("lists the answers to earlier questions as chips", () => {
    const ans = a({ time: "evening", moods: ["chilled", "cultured"], budget: "free" });
    expect(pickedAnswers(ans, 0)).toEqual([]);
    expect(pickedAnswers(ans, 1)).toEqual([{ step: 0, label: "An evening" }]);
    expect(pickedAnswers(ans, 2)).toEqual([
      { step: 0, label: "An evening" },
      { step: 1, label: "Chilled" },
      { step: 1, label: "Cultured" },
    ]);
    expect(pickedAnswers(a({}), 2)).toEqual([{ step: 0, label: "Any time" }]);
  });
});
