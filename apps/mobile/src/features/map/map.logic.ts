import {
  distanceKm,
  distanceText,
  type LatLng,
  type Listing,
  labelText,
  type MapCamera,
  type MapFrame,
  type MapView,
  pinText,
  priceText,
  project,
  pxPerKmAt,
  whenText,
  worldPoint,
} from "@app/shared";
import { space } from "@app/ui";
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

// Whether two zooms look the same.
export const sameZoom = (a: number, b: number): boolean => Math.abs(a - b) < 0.01;

// Whether two camera places look the same on screen: the middles under one point apart and the zoom all but equal. The
// map rounds a little when it comes to rest, so its answer to the app's own move is never exactly what was asked.
export function sameCamera(a: MapCamera, b: MapCamera): boolean {
  const seen: MapView = { center: a.center, width: 0, height: 0, pxPerKm: pxPerKmAt(a.zoom, a.center.lat) };
  const apart = project(b.center.lat, b.center.lng, seen);
  return Math.hypot(apart.x, apart.y) < 1 && sameZoom(a.zoom, b.zoom);
}

// Where things sit on screen: the map area, how much of its top and bottom the bars cover, and the credit's height.
export type MapLayout = MapFrame & { credit: number };

// The gap under and over the credit, which stands on the card and has the buttons on top of it.
export const creditGap = space[1];
// How tall the row of buttons is: 'Search this area' and the round button.
const buttonsHeight = 48;

// How far above the bottom of the map the buttons stand.
export const buttonsBottom = ({ bottom, credit }: Pick<MapLayout, "bottom" | "credit">): number =>
  bottom + creditGap + credit + creditGap;

// The part of the map with nothing over it: under the top bar and above the buttons.
export function clearFrame({ width, height, top, bottom, credit }: MapLayout): MapFrame {
  return { width, height, top, bottom: buttonsBottom({ bottom, credit }) + buttonsHeight };
}

// Whether a round pin on a spot is fully inside that part when the map is at a camera.
export function inClearView(spot: LatLng, size: number, camera: MapCamera, layout: MapLayout): boolean {
  const { width, height, top, bottom } = clearFrame(layout);
  const middle = worldPoint(camera.center, camera.zoom);
  const at = worldPoint(spot, camera.zoom);
  const x = width / 2 + at.x - middle.x;
  const y = height / 2 + at.y - middle.y;
  const reach = size / 2;
  return x >= reach && x <= width - reach && y >= top + reach && y <= height - bottom - reach;
}

// The steps a screen reader can ask the map for.
export type MapDirection = "north" | "south" | "east" | "west";
export type ZoomDirection = "in" | "out";

// Where a zoom step of 1 ends, never past the limits. null when the map is already at the limit, give or take the little
// the map rounds when it comes to rest.
export function nextZoom(
  direction: ZoomDirection,
  zoom: number,
  { min, max }: { min: number; max: number },
): number | null {
  const next = direction === "in" ? Math.min(max, zoom + 1) : Math.max(min, zoom - 1);
  const change = direction === "in" ? next - zoom : zoom - next;
  return change < 0.01 ? null : next;
}

const stepWords: Record<MapDirection | ZoomDirection, string> = {
  north: "Moved north",
  south: "Moved south",
  east: "Moved east",
  west: "Moved west",
  in: "Zoomed in",
  out: "Zoomed out",
};

// What a screen reader says after a step: what happened, then the area the map now shows.
export function stepText(step: MapDirection | ZoomDirection, changed: boolean, area: string): string {
  return `${changed ? stepWords[step] : `Can’t zoom ${step} any further`}. ${area}`;
}

// How long the streets may take before the Map tab says that the map can’t load.
export const mapWaitMs = 10_000;

export type StreetsState = "waiting" | "shown" | "failed";
export type StreetsEvent = "arrived" | "timeUp" | "cannotDraw" | "tryAgain";

// Streets that arrive always show, even late. Only a map still waiting can fail, so streets on screen stay when the
// connection drops.
export function nextStreets(state: StreetsState, event: StreetsEvent): StreetsState {
  if (event === "arrived") return "shown";
  if (event === "tryAgain") return "waiting";
  return state === "waiting" ? "failed" : state;
}

export type MapCard = {
  id: string;
  photo: string | null;
  title: string;
  when: string;
  price: string;
  distance: string;
  labels: Badge[];
  // What to know about the place. null when it is exact.
  note: string | null;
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
    note: listing.approxPlace ? "Approximate place. The meeting point is on the booking page." : null,
  };
}

// What a screen reader calls a round pin: '3 sidequests close together'.
export function groupLabel(count: number): string {
  return `${count} sidequests close together`;
}

// The same for a round pin that hangs under the chosen pin, for what that pin hides: '1 more sidequest here'.
export function hiddenLabel(count: number): string {
  return `${count} more ${count === 1 ? "sidequest" : "sidequests"} here`;
}

// The middle of some places' outer edges, which the map is centred on so that all of them fit around it.
export function middleOfEdges(places: readonly LatLng[]): LatLng {
  const halfway = (values: number[]) => (Math.min(...values) + Math.max(...values)) / 2;
  return { lat: halfway(places.map((p) => p.lat)), lng: halfway(places.map((p) => p.lng)) };
}

export type SpotRow = { id: string; title: string; detail: string; price: string; approximate: boolean };
export type SpotList = { title: string; rows: SpotRow[] };

// The list for several sidequests at one spot, in the order of the results. Ids that are not among them are left out,
// and there is no list for fewer than two.
export function spotList(shown: readonly Listing[], ids: readonly string[], now: Date | string): SpotList | null {
  const there = shown.filter((l) => ids.includes(l.id));
  if (there.length < 2) return null;
  return {
    title: `${there.length} sidequests in this spot`,
    rows: there.map((l) => ({
      id: l.id,
      title: l.title,
      detail: `${whenText(l, now) ?? "Date to be confirmed"} · ${l.venue}`,
      price: pinText(l),
      approximate: l.approxPlace === true,
    })),
  };
}

// Who supplies the map, shown above the card in every state. Each name opens its site.
export const mapCredits = {
  openFreeMap: { name: "OpenFreeMap", url: "https://openfreemap.org" },
  openMapTiles: { name: "OpenMapTiles", url: "https://www.openmaptiles.org" },
  openStreetMap: { name: "OpenStreetMap", url: "https://www.openstreetmap.org/copyright" },
} as const;

export type MapCredit = (typeof mapCredits)[keyof typeof mapCredits];
