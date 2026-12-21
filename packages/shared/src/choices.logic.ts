import { budgetNames, moodNames, timeNames } from "./filter.logic.ts";
import { BudgetChoice, type Filters, MaxKm, TimeChoice } from "./filters.ts";
import { distanceText } from "./format.logic.ts";
import { type LatLng, Mood, type Town } from "./listing.ts";
import { distanceKm, origin, townsNearestFirst } from "./place.logic.ts";

// The choices in the filter sheet, in the order they are shown. The pills on Explore read the same names.

export type FilterKey = "time" | "budget" | "mood" | "distance";
export type FilterOption = { value: string; label: string; selected: boolean };
export type FilterGroup = { key: FilterKey; title: string; multi: boolean; options: FilterOption[] };

const distanceLabel = (km: MaxKm) => (km === "any" ? "Any distance" : `Within ${km} km`);

export function filterChoices(filters: Filters): FilterGroup[] {
  return [
    {
      key: "time",
      title: "Time",
      multi: false,
      options: TimeChoice.options.map((v) => ({ value: v, label: timeNames[v], selected: filters.time === v })),
    },
    {
      key: "budget",
      title: "Budget",
      multi: false,
      options: BudgetChoice.options.map((v) => ({ value: v, label: budgetNames[v], selected: filters.budget === v })),
    },
    {
      key: "mood",
      title: "Mood",
      multi: true,
      options: Mood.options.map((v) => ({ value: v, label: moodNames[v], selected: filters.moods.includes(v) })),
    },
    {
      key: "distance",
      title: "Distance",
      multi: false,
      options: (["any", 2, 5, 10, 25] as const).map((v) => ({
        value: String(v),
        label: distanceLabel(v),
        selected: filters.maxKm === v,
      })),
    },
  ];
}

// The filters after tapping one choice. Time, budget and distance take the one tapped; a mood is turned on or
// off. Anything unknown leaves the filters as they were.
export function chooseFilter(filters: Filters, key: FilterKey, value: string): Filters {
  if (key === "time") {
    const time = TimeChoice.safeParse(value);
    return time.success ? { ...filters, time: time.data } : filters;
  }
  if (key === "budget") {
    const budget = BudgetChoice.safeParse(value);
    return budget.success ? { ...filters, budget: budget.data } : filters;
  }
  if (key === "distance") {
    const maxKm = MaxKm.safeParse(value === "any" ? value : Number(value));
    return maxKm.success ? { ...filters, maxKm: maxKm.data } : filters;
  }
  const mood = Mood.safeParse(value);
  if (!mood.success) return filters;
  const moods = filters.moods.includes(mood.data)
    ? filters.moods.filter((m) => m !== mood.data)
    : [...filters.moods, mood.data];
  return { ...filters, moods };
}

// Clearing filters resets time, budget, moods and distance. The day chip and 'family picks first' (a Profile
// choice) are kept. Every clear button uses this one rule.
export function clearFilters(filters: Filters): Filters {
  return { ...filters, time: "any", budget: "any", moods: [], maxKm: "any" };
}

// True when any filter that clearFilters resets is on; a clear button shows only then.
export function hasFiltersOn(filters: Filters): boolean {
  return filters.time !== "any" || filters.budget !== "any" || filters.moods.length > 0 || filters.maxKm !== "any";
}

export type TownChoice = { slug: string; name: string; detail: string | null; selected: boolean };

// The towns in the town sheet, nearest first. With location off they are ordered from central London and show
// no distance, since it would not be the person's own.
export function townChoices(towns: readonly Town[], location: LatLng | null, selectedSlug: string): TownChoice[] {
  const from = origin(location);
  return townsNearestFirst(towns, from).map((t) => ({
    slug: t.slug,
    name: t.name,
    detail: location ? `${distanceText(distanceKm(from, t))} away` : null,
    selected: t.slug === selectedSlug,
  }));
}

// Where the phone's location stands: off, being found, on, refused by the phone, or not found.
export type LocationStatus = "off" | "finding" | "on" | "denied" | "failed";

const locationNotes: Record<LocationStatus, string> = {
  off: "If it’s off, we show London",
  finding: "Finding where you are…",
  on: "Nearest towns to you first",
  denied: "Location isn’t allowed, so we show London. You can allow it in Settings.",
  failed: "We couldn’t find where you are, so we show London.",
};

// The line under 'Use my location' in the town sheet.
export function locationNote(status: LocationStatus): string {
  return locationNotes[status];
}
