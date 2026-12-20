import { applyFilters, passesFilters } from "./filter.logic.ts";
import type { Filters } from "./filters.ts";
import type { LatLng, Listing } from "./listing.ts";
import { sortListings } from "./order.logic.ts";

const week = 7 * 86_400_000;

export type ExploreSections = {
  // Dated listings added in the 7 days before now that pass the filters, whatever the day chip.
  newThisWeek: Listing[];
  // The chosen day's listings that pass the filters, sorted with sortListings (family first when chosen).
  results: Listing[];
  // Listings without a confirmed date that pass the filters, nearest first. Never placed under a day.
  datesNotConfirmed: Listing[];
  // How many results there are, for the header line ('42 sidequests near you').
  count: number;
};

const ended = (l: Listing, nowMs: number) => l.end !== null && Date.parse(l.end) <= nowMs;

function familyFirst(listings: Listing[]): Listing[] {
  const family = (l: Listing) => l.labels.includes("family");
  return [...listings.filter(family), ...listings.filter((l) => !family(l))];
}

// The sections of the Explore list.
export function exploreSections(
  listings: readonly Listing[],
  filters: Filters,
  from: LatLng,
  now: Date | string,
): ExploreSections {
  const nowMs = (typeof now === "string" ? new Date(now) : now).getTime();
  const passing = listings.filter((l) => passesFilters(l, filters, from));
  const order = (ls: Listing[]) => {
    const sorted = sortListings(ls, from);
    return filters.familyFirst ? familyFirst(sorted) : sorted;
  };
  const newThisWeek = order(
    passing.filter((l) => {
      const added = Date.parse(l.addedAt);
      return l.dateConfirmed && added <= nowMs && added >= nowMs - week && !ended(l, nowMs);
    }),
  );
  const results = order(applyFilters(listings, filters, from, now));
  const datesNotConfirmed = order(passing.filter((l) => !l.dateConfirmed));
  return { newThisWeek, results, datesNotConfirmed, count: results.length };
}
