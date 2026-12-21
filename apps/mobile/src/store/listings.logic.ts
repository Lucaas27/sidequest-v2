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

// Where copies of the saved listings are kept, so they still show after a change of town or a newer reply.
export const savedListingsKey = "sidequest.saved.v1";

// A copy of each saved listing, in saved order: the newest one seen this session, else the kept copy.
// Unsaved ones are dropped; a saved id with no copy anywhere is left out.
export function savedCopies(
  savedIds: readonly string[],
  seen: ReadonlyMap<string, Listing>,
  kept: readonly Listing[],
): Listing[] {
  const keptById = new Map(kept.map((l) => [l.id, l]));
  return savedIds.flatMap((id) => {
    const copy = seen.get(id) ?? keptById.get(id);
    return copy ? [copy] : [];
  });
}

// The latest listings plus any saved copies they no longer hold.
export function withSaved(listings: readonly Listing[], saved: readonly Listing[]): Listing[] {
  const ids = new Set(listings.map((l) => l.id));
  return [...listings, ...saved.filter((l) => !ids.has(l.id))];
}
