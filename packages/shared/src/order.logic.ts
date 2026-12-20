import type { LatLng, Listing } from "./listing.ts";
import { distanceKm } from "./place.logic.ts";

// Results in order of start time, then distance from `from`. Listings without a date come last, nearest first.
// Does not change the list it is given.
export function sortListings(listings: readonly Listing[], from: LatLng): Listing[] {
  return listings
    .map((listing) => ({
      listing,
      time: listing.start === null ? Number.POSITIVE_INFINITY : Date.parse(listing.start),
      km: distanceKm(from, listing),
    }))
    .sort((a, b) => a.time - b.time || a.km - b.km)
    .map(({ listing }) => listing);
}
