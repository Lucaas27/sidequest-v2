import type { LatLng, Town } from "./listing.ts";

// Where distances are measured from when location is off.
export const centralLondon: LatLng = { lat: 51.5072, lng: -0.1276 };

const earthRadiusKm = 6371;
const toRadians = (deg: number) => (deg * Math.PI) / 180;

// Straight-line (haversine) distance in km, rounded to one decimal.
export function distanceKm(a: LatLng, b: LatLng): number {
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRadians(a.lat)) * Math.cos(toRadians(b.lat)) * Math.sin(dLng / 2) ** 2;
  const km = 2 * earthRadiusKm * Math.asin(Math.min(1, Math.sqrt(h)));
  return Math.round(km * 10) / 10;
}

// The point distances are measured from: the person's location, or central London when it is off.
export function origin(location: LatLng | null): LatLng {
  return location ? { lat: location.lat, lng: location.lng } : { ...centralLondon };
}

// Towns sorted nearest first. Does not change the list it is given.
export function townsNearestFirst(towns: readonly Town[], from: LatLng): Town[] {
  return towns
    .map((town) => ({ town, km: distanceKm(from, town) }))
    .sort((a, b) => a.km - b.km)
    .map(({ town }) => town);
}

// The town a point belongs to: the one whose centre is nearest. null when there are no towns.
export function nearestTown(point: LatLng, towns: readonly Town[]): Town | null {
  let best: Town | null = null;
  let bestKm = Number.POSITIVE_INFINITY;
  for (const town of towns) {
    const km = distanceKm(point, town);
    if (km < bestKm) {
      best = town;
      bestKm = km;
    }
  }
  return best;
}

// Where distances are measured from (Explore, the quiz, Map and Saved): the phone when it is in the chosen town (nearest to that town's
// centre), otherwise the town's centre, so 'Within 10 km' still makes sense after picking a town far away.
export function measureFrom(town: Town, phone: LatLng | null, towns: readonly Town[]): LatLng {
  if (phone && nearestTown(phone, towns)?.slug === town.slug) return { lat: phone.lat, lng: phone.lng };
  return { lat: town.lat, lng: town.lng };
}
