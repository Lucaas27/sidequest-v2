import { z } from "zod";
import { Mood, Weekday } from "./listing.ts";

// The day chips on Explore: Today, Tomorrow, This weekend, a weekday, or Every week (weekly listings).
export const DayChip = z.union([z.enum(["today", "tomorrow", "weekend", "everyWeek"]), Weekday]);
export type DayChip = z.infer<typeof DayChip>;

// How long someone has: a couple of hours (3 or less), an evening (on from 17:00), a whole day (5 hours or more).
export const TimeChoice = z.enum(["any", "coupleOfHours", "evening", "wholeDay"]);
export type TimeChoice = z.infer<typeof TimeChoice>;

export const BudgetChoice = z.enum(["any", "free", "under10", "under20", "under50"]);
export type BudgetChoice = z.infer<typeof BudgetChoice>;

export const MaxKm = z.union([z.literal(2), z.literal(5), z.literal(10), z.literal(25), z.literal("any")]);
export type MaxKm = z.infer<typeof MaxKm>;

// Everything chosen on Explore and in the mood quiz.
export const Filters = z.object({
  day: DayChip,
  time: TimeChoice,
  budget: BudgetChoice,
  moods: z.array(Mood).refine((m) => new Set(m).size === m.length, "moods must not repeat"),
  maxKm: MaxKm,
  // Show family listings first; it changes the order, never what is shown.
  familyFirst: z.boolean(),
});
export type Filters = z.infer<typeof Filters>;

export const defaultFilters: Filters = {
  day: "today",
  time: "any",
  budget: "any",
  moods: [],
  maxKm: "any",
  familyFirst: false,
};
