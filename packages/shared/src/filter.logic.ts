import { matchesDay } from "./days.logic.ts";
import type { BudgetChoice, Filters, MaxKm, TimeChoice } from "./filters.ts";
import { inUk } from "./format.logic.ts";
import type { LatLng, Listing, Mood } from "./listing.ts";
import { sortListings } from "./order.logic.ts";
import { distanceKm } from "./place.logic.ts";

const hour = 3_600_000;
const budgetLimit: Record<Exclude<BudgetChoice, "any" | "free">, number> = { under10: 10, under20: 20, under50: 50 };

function fitsBudget(listing: Listing, budget: BudgetChoice): boolean {
  if (budget === "any") return true;
  if (budget === "free") return listing.priceGBP === 0;
  // 'Under £20' means less than £20.
  return listing.priceGBP < budgetLimit[budget];
}

function minutesOfDay(date: Date): number {
  const [h, m] = inUk(date).time.split(":").map(Number);
  return (h as number) * 60 + (m as number);
}

const eveningFrom = 17 * 60;

// Time choices need a date. Listings without one are kept, since nobody can tell yet.
function fitsTime(listing: Listing, time: TimeChoice): boolean {
  if (time === "any" || listing.start === null) return true;
  const start = new Date(listing.start);
  const end = listing.end === null ? null : new Date(listing.end);
  const hours = end === null ? null : (end.getTime() - start.getTime()) / hour;
  if (time === "coupleOfHours") return hours === null || hours <= 3;
  if (time === "wholeDay") return hours !== null && hours >= 5;
  // An evening: starts at 17:00 or later, or is still on after 17:00 (or past midnight).
  if (minutesOfDay(start) >= eveningFrom) return true;
  if (end === null) return false;
  return inUk(end).dayNumber > inUk(start).dayNumber || minutesOfDay(end) > eveningFrom;
}

function fitsDistance(listing: Listing, maxKm: MaxKm, from: LatLng): boolean {
  return maxKm === "any" || distanceKm(from, listing) <= maxKm;
}

function fitsMoods(listing: Listing, moods: readonly Mood[]): boolean {
  return moods.length === 0 || moods.some((m) => listing.moods.includes(m));
}

// Every filter except the day chip: time, budget, mood and distance.
export function passesFilters(listing: Listing, filters: Filters, from: LatLng): boolean {
  return (
    fitsBudget(listing, filters.budget) &&
    fitsDistance(listing, filters.maxKm, from) &&
    fitsMoods(listing, filters.moods) &&
    fitsTime(listing, filters.time)
  );
}

// The listings for the chosen day that pass every filter, sorted by start time then distance.
// Listings without a confirmed date are never included (they go under 'Dates not confirmed').
export function applyFilters(
  listings: readonly Listing[],
  filters: Filters,
  from: LatLng,
  now: Date | string,
): Listing[] {
  return sortListings(
    listings.filter((l) => matchesDay(l, filters.day, now) && passesFilters(l, filters, from)),
    from,
  );
}

export type Pill = { text: string; on: boolean };
export type FilterSummary = { time: Pill; budget: Pill; mood: Pill; distance: Pill };

export const timeNames: Record<TimeChoice, string> = {
  any: "Any time",
  coupleOfHours: "A couple of hours",
  evening: "An evening",
  wholeDay: "A whole day",
};
export const budgetNames: Record<BudgetChoice, string> = {
  any: "Any budget",
  free: "Free",
  under10: "Under £10",
  under20: "Under £20",
  under50: "Under £50",
};
export const moodNames: Record<Mood, string> = {
  chilled: "Chilled",
  lively: "Lively",
  outdoorsy: "Outdoorsy",
  somethingNew: "Something new",
  familyFun: "Family fun",
  cultured: "Cultured",
  foodDrink: "Food & drink",
};

function moodText(moods: readonly Mood[]): string {
  const [first, second] = moods;
  if (first === undefined) return "Mood";
  if (moods.length === 1) return moodNames[first];
  if (moods.length === 2 && second !== undefined) return `${moodNames[first]}, ${moodNames[second]}`;
  return `${moodNames[first]} +${moods.length - 1}`;
}

// Text for the filter pills on Explore ('Any time', 'Under £20', 'Mood', 'Within 10 km'); on is true when a
// choice narrows the list, so the pill is drawn selected.
export function filterSummary(filters: Filters): FilterSummary {
  return {
    time: { text: timeNames[filters.time], on: filters.time !== "any" },
    budget: { text: budgetNames[filters.budget], on: filters.budget !== "any" },
    mood: { text: moodText(filters.moods), on: filters.moods.length > 0 },
    distance: {
      text: filters.maxKm === "any" ? "Any distance" : `Within ${filters.maxKm} km`,
      on: filters.maxKm !== "any",
    },
  };
}
