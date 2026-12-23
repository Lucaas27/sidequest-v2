import type { LatLng, Listing } from "./listing.ts";
import { distanceKm } from "./place.logic.ts";

// The rules for the map: where a place lands on screen, what the view shows, what a pin says and what the area is
// called. The view is treated as a flat picture centred on a point, at the scale of that point.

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

// The middle of the whole map, including the part under the bars, and how far it is zoomed in. The map libraries use this.
export type MapCamera = { center: LatLng; zoom: number };
// The whole map's size in points, and how much of its top and bottom the bars cover.
export type MapFrame = { width: number; height: number; top: number; bottom: number };

// The street map draws the whole world 512 points wide at zoom 0, and twice as wide with each zoom.
const worldPx = (zoom: number) => 512 * 2 ** zoom;
const equatorKm = 40075.017;
const toRadians = (deg: number) => (deg * Math.PI) / 180;

// The scale at a zoom. It depends on the latitude, because the street map stretches places away from the equator.
export function pxPerKmAt(zoom: number, lat: number): number {
  return worldPx(zoom) / (equatorKm * Math.cos(toRadians(lat)));
}

// The zoom that gives a scale: the other way round from pxPerKmAt.
export function zoomFor(pxPerKm: number, lat: number): number {
  return Math.log2((pxPerKm * equatorKm * Math.cos(toRadians(lat))) / 512);
}

// A place on the street map's picture of the whole world, in points from its top left corner. It does not depend on what
// the map shows, so the distance between two places stays the same while the map is dragged.
export function worldPoint(place: LatLng, zoom: number): ScreenPoint {
  const north = Math.asinh(Math.tan(toRadians(place.lat)));
  return { x: worldPx(zoom) * (place.lng / 360 + 0.5), y: worldPx(zoom) * (0.5 - north / (2 * Math.PI)) };
}

// The point a number of screen points straight below another. It uses the street map's own (Mercator) stretching, so
// going down and back up ends on the same spot at any zoom.
function pointBelow(from: LatLng, px: number, zoom: number): LatLng {
  const y = Math.asinh(Math.tan(toRadians(from.lat))) - (px * 2 * Math.PI) / worldPx(zoom);
  return { lat: (Math.atan(Math.sinh(y)) * 180) / Math.PI, lng: from.lng };
}

// How far the middle of the uncovered part is below the middle of the whole map, in points.
const uncoveredOffset = (frame: MapFrame) => (frame.top - frame.bottom) / 2;

// What a person can see for a camera: the part of the map the bars leave uncovered.
export function viewFromCamera(camera: MapCamera, frame: MapFrame): MapView {
  const center = pointBelow(camera.center, uncoveredOffset(frame), camera.zoom);
  return {
    center,
    width: frame.width,
    height: Math.max(1, frame.height - frame.top - frame.bottom),
    pxPerKm: pxPerKmAt(camera.zoom, center.lat),
  };
}

// The camera that puts a point in the middle of the uncovered part.
export function cameraForView(center: LatLng, zoom: number, frame: MapFrame): MapCamera {
  return { center: pointBelow(center, -uncoveredOffset(frame), zoom), zoom };
}

// The server looks at most this far from the middle (ListingsQuery), so the map never shows more than that.
const maxHalfDiagonalKm = 50;
// As far in as the map goes: single buildings.
export const maxMapZoom = 18;

// As far out as the map may go: the corners of the uncovered part are then 50 km from its middle.
export function minMapZoom(view: MapView): number {
  return zoomFor(Math.hypot(view.width, view.height) / 2 / maxHalfDiagonalKm, view.center.lat);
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
