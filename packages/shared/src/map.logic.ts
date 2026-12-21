import type { LatLng, Listing } from "./listing.ts";
import { distanceKm } from "./place.logic.ts";

// The rules for the drawn map: where a place lands on screen, what the view shows, what a pin says
// and what the area is called. The map is a flat picture centred on a point, at a fixed scale.

// What the map shows: the point in the middle, the size of the map on screen in points, and its scale.
export type MapView = { center: LatLng; width: number; height: number; pxPerKm: number };
export type ScreenPoint = { x: number; y: number };

// The usual scale: 150 points per km, so a phone shows about 2.6 km across.
export const mapPxPerKm = 150;
// Used until the real size of the map on screen is known.
export const defaultMapSize = { width: 390, height: 700 };
// Within this distance of the town's centre the area is called the city centre.
const cityCentreKm = 1.5;
// Further than this from every listing, the area is just called by the town's name.
const nearbyAreaKm = 3;

const kmPerDegreeLat = 111.2;
const kmPerDegreeLng = (lat: number) => kmPerDegreeLat * Math.cos((lat * Math.PI) / 180);

// A place's point on screen, measured from the map's top left corner.
export function project(lat: number, lng: number, view: MapView): ScreenPoint {
  const eastKm = (lng - view.center.lng) * kmPerDegreeLng(view.center.lat);
  const northKm = (lat - view.center.lat) * kmPerDegreeLat;
  return { x: view.width / 2 + eastKm * view.pxPerKm, y: view.height / 2 - northKm * view.pxPerKm };
}

// The view the map opens on: centred on the town, at the usual scale.
export function viewAround(town: LatLng, size: { width: number; height: number } = defaultMapSize): MapView {
  return { center: { lat: town.lat, lng: town.lng }, width: size.width, height: size.height, pxPerKm: mapPxPerKm };
}

// The view after a drag of dx, dy points: the map moves with the finger.
export function panView(view: MapView, dx: number, dy: number): MapView {
  const lat = view.center.lat + dy / view.pxPerKm / kmPerDegreeLat;
  const lng = view.center.lng - dx / view.pxPerKm / kmPerDegreeLng(view.center.lat);
  return { ...view, center: { lat, lng } };
}

// The listings whose point is on screen, in the order given.
export function inView<T extends LatLng>(listings: readonly T[], view: MapView): T[] {
  return listings.filter((l) => {
    const { x, y } = project(l.lat, l.lng, view);
    return x >= 0 && x <= view.width && y >= 0 && y <= view.height;
  });
}

function pounds(amount: number): string {
  return Number.isInteger(amount) ? `£${amount}` : `£${amount.toFixed(2)}`;
}

// What a price pin says: '£14', 'Free' or 'From £12'.
export function pinText(listing: Pick<Listing, "priceGBP" | "priceFrom">): string {
  if (listing.priceGBP === 0) return "Free";
  return listing.priceFrom ? `From ${pounds(listing.priceGBP)}` : pounds(listing.priceGBP);
}

// The name in the map's top bar: 'Leeds city centre', the area of the nearest listing, or the town.
export function areaName(
  view: MapView,
  town: { name: string } & LatLng,
  listings: readonly Pick<Listing, "lat" | "lng" | "area">[],
): string {
  if (distanceKm(view.center, town) <= cityCentreKm) return `${town.name} city centre`;
  let nearest: { area: string; km: number } | null = null;
  for (const l of listings) {
    const km = distanceKm(view.center, l);
    if (km <= nearbyAreaKm && (nearest === null || km < nearest.km)) nearest = { area: l.area, km };
  }
  return nearest?.area ?? town.name;
}
