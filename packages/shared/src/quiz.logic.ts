import { applyFilters, budgetNames, moodNames, timeNames } from "./filter.logic.ts";
import { BudgetChoice, type DayChip, type Filters, TimeChoice } from "./filters.ts";
import { inUk, weekdayNames } from "./format.logic.ts";
import { type LatLng, type Listing, Mood } from "./listing.ts";

// The mood quiz ('Help me choose'): three questions that set the time, mood and budget filters.

export type QuizAnswers = { time: TimeChoice; moods: Mood[]; budget: BudgetChoice };
export type QuizKey = "time" | "mood" | "budget";
// The name of the line icon drawn on an option card; the phone picks the matching Lucide icon.
export type QuizIcon =
  | "clock"
  | "sunset"
  | "sun"
  | "infinity"
  | "moon"
  | "sparkles"
  | "tag"
  | "user"
  | "compass"
  | "gift"
  | "coins"
  | "wallet"
  | "banknote"
  | "utensils";
export type QuizOption = { value: string; title: string; subline: string; icon: QuizIcon };
export type QuizQuestion = { key: QuizKey; title: string; hint: string; multi: boolean; options: QuizOption[] };

export const quizLength = 3;
// The most moods someone can pick in question 2.
export const maxQuizMoods = 2;

const timeOptions: Record<TimeChoice, Omit<QuizOption, "value" | "title">> = {
  coupleOfHours: { subline: "Three hours or less", icon: "clock" },
  evening: { subline: "From 5pm, maybe late", icon: "sunset" },
  wholeDay: { subline: "Five hours or more", icon: "sun" },
  any: { subline: "Show me everything", icon: "infinity" },
};
const timeOrder: TimeChoice[] = ["coupleOfHours", "evening", "wholeDay", "any"];

// Sublines and icons as drawn in design/quiz.html.
const moodOptions: Record<Mood, Omit<QuizOption, "value" | "title">> = {
  chilled: { subline: "Low-key, a drink, good music", icon: "moon" },
  lively: { subline: "Crowds, dancing, a big night", icon: "sparkles" },
  outdoorsy: { subline: "Fresh air, walks, markets", icon: "sun" },
  somethingNew: { subline: "A class, a tour, a first time", icon: "tag" },
  familyFun: { subline: "Sidequests the kids will love too", icon: "user" },
  cultured: { subline: "Theatre, galleries, talks", icon: "compass" },
  foodDrink: { subline: "Street food, tastings, a good meal", icon: "utensils" },
};

const budgetOptions: Record<BudgetChoice, Omit<QuizOption, "value" | "title">> = {
  free: { subline: "Costs nothing to go", icon: "gift" },
  under10: { subline: "Small change", icon: "coins" },
  under20: { subline: "A night out, not a splurge", icon: "wallet" },
  under50: { subline: "Worth treating yourself", icon: "banknote" },
  any: { subline: "Price is no object", icon: "infinity" },
};
const budgetOrder: BudgetChoice[] = ["free", "under10", "under20", "under50", "any"];

export function quizQuestions(): QuizQuestion[] {
  return [
    {
      key: "time",
      title: "How much time have you got?",
      hint: "Pick one.",
      multi: false,
      options: timeOrder.map((v) => ({ value: v, title: timeNames[v], ...timeOptions[v] })),
    },
    {
      key: "mood",
      title: "What’s the mood?",
      hint: "Pick one or two.",
      multi: true,
      options: Mood.options.map((v) => ({ value: v, title: moodNames[v], ...moodOptions[v] })),
    },
    {
      key: "budget",
      title: "What’s the budget?",
      hint: "Pick one.",
      multi: false,
      options: budgetOrder.map((v) => ({ value: v, title: budgetNames[v], ...budgetOptions[v] })),
    },
  ];
}

// The quiz starts from the filters already set, so opening it again shows the earlier answers.
export function answersFrom(filters: Filters): QuizAnswers {
  return { time: filters.time, moods: filters.moods.slice(0, maxQuizMoods), budget: filters.budget };
}

// The answers after one tap. A mood turns on or off; a third mood replaces the first one picked.
export function chooseAnswer(answers: QuizAnswers, key: QuizKey, value: string): QuizAnswers {
  if (key === "time") {
    const time = TimeChoice.safeParse(value);
    return time.success ? { ...answers, time: time.data } : answers;
  }
  if (key === "budget") {
    const budget = BudgetChoice.safeParse(value);
    return budget.success ? { ...answers, budget: budget.data } : answers;
  }
  const mood = Mood.safeParse(value);
  if (!mood.success) return answers;
  if (answers.moods.includes(mood.data)) return { ...answers, moods: answers.moods.filter((m) => m !== mood.data) };
  return { ...answers, moods: [...answers.moods, mood.data].slice(-maxQuizMoods) };
}

// The filters the quiz leaves on Explore: its three answers, with the day, distance and family order kept.
export function filtersFromAnswers(answers: QuizAnswers, current: Filters): Filters {
  return { ...current, time: answers.time, moods: [...answers.moods], budget: answers.budget };
}

// How many listings Explore would show with these answers (its main results, not 'Dates not confirmed').
export function matchCount(
  listings: readonly Listing[],
  answers: QuizAnswers,
  current: Filters,
  from: LatLng,
  now: Date | string,
): number {
  return applyFilters(listings, filtersFromAnswers(answers, current), from, now).length;
}

export function progressText(step: number): string {
  return `Question ${step + 1} of ${quizLength}`;
}

const eveningHour = 17;

// 'tonight', 'this weekend', 'Saturday': when the chosen day is, for the quiz's sentences.
function whenWords(day: DayChip, answers: QuizAnswers, now: Date | string): string {
  if (day === "today") {
    const hour = Number(inUk(new Date(now)).time.slice(0, 2));
    return answers.time === "evening" || hour >= eveningHour ? "tonight" : "today";
  }
  if (day === "tomorrow") return "tomorrow";
  if (day === "weekend") return "this weekend";
  if (day === "everyWeek") return "every week";
  return weekdayNames[day];
}

const isWeekday = (day: DayChip) => !["today", "tomorrow", "weekend", "everyWeek"].includes(day);

// '14 matches' 'so far tonight', under the options.
export function matchesText(
  count: number,
  day: DayChip,
  answers: QuizAnswers,
  now: Date | string,
): { count: string; rest: string } {
  const when = whenWords(day, answers, now);
  return {
    count: `${count} ${count === 1 ? "match" : "matches"}`,
    rest: `so far ${isWeekday(day) ? `on ${when}` : when}`,
  };
}

// The words when nothing matches, as in design/quiz-empty.html.
export function noMatchesText(
  answers: QuizAnswers,
  day: DayChip,
  now: Date | string,
): { title: string; body: string; seeAll: string } {
  const when = whenWords(day, answers, now);
  const onWhen = isWeekday(day) ? `on ${when}` : when;
  const moods = answers.moods.map((m) => moodNames[m].toLowerCase()).join(" and ");
  const first = moods ? `Nothing ${moods} is on ${when}.` : `Nothing fits those answers ${onWhen}.`;
  const next = day === "weekend" ? "Try another mood or budget." : "Try another mood or look at the weekend.";
  return { title: "No matches for that mix", body: `${first} ${next}`, seeAll: `See everything ${onWhen}` };
}

// The answers to earlier questions, shown as chips above the options; tapping one goes back to its question.
export function pickedAnswers(answers: QuizAnswers, step: number): { step: number; label: string }[] {
  const picked: { step: number; label: string }[] = [];
  if (step > 0) picked.push({ step: 0, label: timeNames[answers.time] });
  if (step > 1) for (const m of answers.moods) picked.push({ step: 1, label: moodNames[m] });
  return picked;
}
