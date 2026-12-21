import type { LatLng, Listing } from "./listing.ts";
import { distanceKm } from "./place.logic.ts";

// The rules for the drawn map: where a place lands on screen, what the view shows, what a pin says
// and what the area is called. The map is a flat picture centred on a point, at a fixed scale.

// What the map shows: the point in the middle, the size of the map on screen in points, and its scale.
export type MapView = { center: LatLng; width: number; height: number; pxPerKm: number };
export type ScreenPoint = { x: number; y: number };

// The usual scale: 200 points per km, so a phone shows about 2 km across.
export const mapPxPerKm = 200;
// The part of the map left uncovered on a phone, used until the real size is known.
export const defaultMapSize = { width: 390, height: 480 };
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
export function pinText(listing: Pick<Listing, "priceGBP" | "priceFrom" | "priceNote">): string {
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

// A price pin's box in points: 32 tall plus a little air, and wide enough for its text (at least 44 to tap).
export const pinBoxHeight = 36;
export function pinBoxWidth(text: string): number {
  return Math.max(44, 26 + 8 * text.length);
}

type PlacedPin = { id: string; text: string; x: number; y: number };

// Nudges pins that would cover each other to a free spot nearby, so each one can be seen and tapped.
// x, y is the bottom middle of the pin. The first pin never moves, so pass the chosen pin first.
export function spreadPins<T extends PlacedPin>(pins: readonly T[]): T[] {
  const placed: T[] = [];
  const clashes = (p: PlacedPin) =>
    placed.some(
      (q) =>
        Math.abs(p.x - q.x) < (pinBoxWidth(p.text) + pinBoxWidth(q.text)) / 2 && Math.abs(p.y - q.y) < pinBoxHeight,
    );
  for (const pin of pins) {
    const w = pinBoxWidth(pin.text) + 4;
    const tries: [number, number][] = [[0, 0]];
    for (let k = 1; k <= 3; k++) {
      tries.push([0, -k * pinBoxHeight], [0, k * pinBoxHeight], [k * w, 0], [-k * w, 0]);
      tries.push([w, -k * pinBoxHeight], [-w, -k * pinBoxHeight], [w, k * pinBoxHeight], [-w, k * pinBoxHeight]);
    }
    const spot = tries.map(([dx, dy]) => ({ ...pin, x: pin.x + dx, y: pin.y + dy })).find((p) => !clashes(p));
    placed.push(spot ?? pin);
  }
  return placed;
}
