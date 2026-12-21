import type { LatLng, Listing } from "@app/shared";

// How far around the chosen town the phone asks our server to look.
export const listingsKm = 25;

// Where the last reply for a town is kept on the phone.
export const keptListingsKey = (townSlug: string) => `sidequest.listings.v1.${townSlug}`;

// GET <api>/listings?lat&lng&km. A trailing slash on the address is fine.
export function listingsUrl(apiUrl: string, point: LatLng, km: number = listingsKm): string {
  const params = new URLSearchParams({ lat: String(point.lat), lng: String(point.lng), km: String(km) });
  return `${apiUrl.replace(/\/+$/, "")}/listings?${params}`;
}

// Listings on hand (fresh or kept) are always shown. Without any, a failed ask is an error, otherwise still loading.
export function listingsStatus(shown: readonly Listing[] | undefined, failed: boolean): "loading" | "ready" | "error" {
  if (shown) return "ready";
  return failed ? "error" : "loading";
}

// Every listing seen this session, by id, so Details can open any listing a screen showed. Newer copies win.
export function rememberListings(
  seen: ReadonlyMap<string, Listing>,
  listings: readonly Listing[],
): Map<string, Listing> {
  const next = new Map(seen);
  for (const l of listings) next.set(l.id, l);
  return next;
}
