import {
  distanceKm,
  distanceText,
  type LatLng,
  type Listing,
  labelText,
  type MapCamera,
  type MapView,
  priceText,
  project,
  pxPerKmAt,
  whenText,
} from "@app/shared";
import type { Badge } from "@app/ui/native";

// The words on the Map tab: the count over the card and the card for the chosen pin.

// '12 sidequests in this area' or '1 sidequest in this area'.
export function countText(count: number): string {
  return `${count} ${count === 1 ? "sidequest" : "sidequests"} in this area`;
}

// How far 'Search this area' asks the server to look: from the view's centre to its corners, so everything on screen is
// covered. Half the diagonal in km, rounded up to 0.1 and kept to the 1 to 50 km the server takes.
export function searchKm(view: MapView): number {
  const halfDiagonalKm = Math.hypot(view.width, view.height) / 2 / view.pxPerKm;
  return Math.min(50, Math.max(1, Math.ceil(halfDiagonalKm * 10) / 10));
}

// Whether two camera places look the same on screen: the middles under one point apart and the zoom all but equal. The
// map rounds a little when it comes to rest, so its answer to the app's own move is never exactly what was asked.
export function sameCamera(a: MapCamera, b: MapCamera): boolean {
  const seen: MapView = { center: a.center, width: 0, height: 0, pxPerKm: pxPerKmAt(a.zoom, a.center.lat) };
  const apart = project(b.center.lat, b.center.lng, seen);
  return Math.hypot(apart.x, apart.y) < 1 && Math.abs(a.zoom - b.zoom) < 0.01;
}

export type MapCard = {
  id: string;
  photo: string | null;
  title: string;
  when: string;
  price: string;
  distance: string;
  labels: Badge[];
};

// The small card under the map for the chosen pin. Distances are measured from the same point as Explore.
export function mapCard(listing: Listing, from: LatLng, now: Date | string): MapCard {
  return {
    id: listing.id,
    photo: listing.photo,
    title: listing.title,
    when: whenText(listing, now) ?? "Date to be confirmed",
    price: priceText(listing),
    distance: distanceText(distanceKm(from, listing), listing),
    labels: listing.labels.map((label) => ({ text: labelText(label), tone: label === "free" ? "free" : "plain" })),
  };
}

// Who supplies the map, shown above the card in every state. Each name opens its site.
export const mapCredits = {
  openFreeMap: { name: "OpenFreeMap", url: "https://openfreemap.org" },
  openMapTiles: { name: "OpenMapTiles", url: "https://www.openmaptiles.org" },
  openStreetMap: { name: "OpenStreetMap", url: "https://www.openstreetmap.org/copyright" },
} as const;

export type MapCredit = (typeof mapCredits)[keyof typeof mapCredits];
