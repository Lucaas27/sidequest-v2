import { type LatLng, type MapFrame, maxMapZoom, type ScreenPoint, worldPoint } from "@app/shared";
import { borderWidth, fontSize, space } from "@app/ui";

// Which pins on the Map would cover each other and join into one round pin, and how far to zoom in to pull them apart.

export type GroupPin = LatLng & { id: string; text: string };

// pill: a price pill whose tip ends on the spot, so the pill itself is pinTip above it. round: a round pin centred on the
// spot. under: a round pin whose top middle is on the chosen mark's spot, for what the chosen mark hides. Under a chosen
// round pin it is drawn lower: see hangsBelow.
export type Place = "pill" | "round" | "under";
// One thing drawn on the map, for one or more pins.
export type Mark = LatLng & { ids: string[]; chosen: boolean; place: Place };

export type PinSize = { width: number; height: number };

// The sizes of a pin in map.screen.tsx. Change them together.
const pillMinWidth = 44;
const pillMinHeight = 32;
const chosenPillMinHeight = 40;
const roundPinMin = 44;
const roundPinEdge = 2;
// The space between the bottom of a price pill and its spot. The pill's pointed tip fills it.
export const pinTip = 6;
// Bold letters and digits are about this wide and a line this tall, as a share of the text size. A little generous, so
// pins join just before they touch.
const letterWidth = 0.6;
const lineHeight = 1.25;
const capitalHeight = 0.7;

// The estimated drawn size of a price pill.
export function pinSize(text: string, chosen: boolean, fontScale: number): PinSize {
  const size = (chosen ? fontSize.md : fontSize.sm) * fontScale;
  return {
    width: Math.max(pillMinWidth, text.length * letterWidth * size + 2 * (space[3] + borderWidth)),
    height: Math.max(chosen ? chosenPillMinHeight : pillMinHeight, lineHeight * size + 2 * (space[1] + borderWidth)),
  };
}

// How wide and tall a round pin is: room for its label from corner to corner.
export function roundPinSize(label: string, fontScale: number): number {
  const size = fontSize.md * fontScale;
  return Math.max(roundPinMin, Math.hypot(label.length * letterWidth, capitalHeight) * size + 2 * roundPinEdge);
}

// How far below the spot the hanging pin starts. A chosen pill's tip ends on the spot, but the round pin of several
// chosen ones is centred on it, so its lower half is cleared first.
export function hangsBelow(chosenCount: number, fontScale: number): number {
  return chosenCount > 1 ? roundPinSize(String(chosenCount), fontScale) / 2 : 0;
}

// Where something is drawn, in world points. Pills and round pins have round ends, so each is a level line with the same
// reach all around it. For a round pin the line has no length.
type Shape = { middle: ScreenPoint; halfLine: number; reach: number };

// A pill without its tip: the tip may reach over other pins.
function pillShape(spot: ScreenPoint, { width, height }: PinSize): Shape {
  return {
    middle: { x: spot.x, y: spot.y - pinTip - height / 2 },
    halfLine: Math.max(0, width - height) / 2,
    reach: height / 2,
  };
}

const roundShape = (middle: ScreenPoint, size: number): Shape => ({ middle, halfLine: 0, reach: size / 2 });

const distance = (a: ScreenPoint, b: ScreenPoint) => Math.hypot(a.x - b.x, a.y - b.y);

// The distance between the lines of two shapes.
function lineGap(a: Shape, b: Shape): number {
  const across = Math.max(0, Math.abs(a.middle.x - b.middle.x) - a.halfLine - b.halfLine);
  return Math.hypot(across, a.middle.y - b.middle.y);
}

const overlaps = (a: Shape, b: Shape) => lineGap(a, b) < a.reach + b.reach;

// Pins that are drawn together, while the groups are being worked out.
type Cluster = { pins: GroupPin[]; at: LatLng; spot: ScreenPoint; shape: Shape };

// Whether the chosen mark hides another one: the other's middle is under it, or their spots are no further apart than a
// tip. A round pin at a chosen pill's own spot has its middle just below the pill, at the tip's point.
function hides(chosen: Cluster, other: Cluster): boolean {
  const covered = lineGap(chosen.shape, roundShape(other.shape.middle, 0)) <= chosen.shape.reach + 0.01;
  return covered || distance(chosen.spot, other.spot) <= pinTip;
}

function clusterOf(pins: GroupPin[], at: LatLng, zoom: number, fontScale: number, chosen = false): Cluster {
  const spot = worldPoint(at, zoom);
  const [only] = pins;
  const shape =
    only && pins.length === 1
      ? pillShape(spot, pinSize(only.text, chosen, fontScale))
      : roundShape(spot, roundPinSize(String(pins.length), fontScale));
  return { pins, at, spot, shape };
}

// The average place of the members of two clusters. Members at the same spot give exactly that spot.
function averageOf(a: Cluster, b: Cluster): LatLng {
  const share = b.pins.length / (a.pins.length + b.pins.length);
  return { lat: a.at.lat + (b.at.lat - a.at.lat) * share, lng: a.at.lng + (b.at.lng - a.at.lng) * share };
}

// Joins the closest two clusters that overlap until none do. Each cluster remembers its closest overlapping one, so a
// join only looks again where something changed.
function joinOverlapping(start: Cluster[], zoom: number, fontScale: number): Cluster[] {
  type Entry = { cluster: Cluster; closest: { entry: Entry; apart: number } | null };
  let entries: Entry[] = start.map((cluster) => ({ cluster, closest: null }));

  const consider = (entry: Entry, other: Entry) => {
    if (entry === other || !overlaps(entry.cluster.shape, other.cluster.shape)) return;
    const apart = distance(entry.cluster.spot, other.cluster.spot);
    if (!entry.closest || apart < entry.closest.apart) entry.closest = { entry: other, apart };
  };
  const look = (entry: Entry) => {
    entry.closest = null;
    for (const other of entries) consider(entry, other);
  };
  entries.forEach(look);

  for (;;) {
    let first: Entry | null = null;
    for (const entry of entries) {
      if (entry.closest && (!first?.closest || entry.closest.apart < first.closest.apart)) first = entry;
    }
    if (!first?.closest) return entries.map((entry) => entry.cluster);

    const a = first;
    const b = first.closest.entry;
    const pins = [...a.cluster.pins, ...b.cluster.pins];
    const joined: Entry = {
      cluster: clusterOf(pins, averageOf(a.cluster, b.cluster), zoom, fontScale),
      closest: null,
    };
    entries = entries.filter((entry) => entry !== b).map((entry) => (entry === a ? joined : entry));
    look(joined);
    for (const entry of entries) {
      if (entry.closest?.entry === a || entry.closest?.entry === b) look(entry);
      else consider(entry, joined);
    }
  }
}

// Everything the chosen mark hides, as one cluster hanging from its spot, and the clusters that are left. Whatever the
// hanging pin would cover joins it too, and it stays where it is.
function hangUnder(
  chosen: Cluster,
  clusters: Cluster[],
  fontScale: number,
): { under: Cluster | null; rest: Cluster[] } {
  const top = chosen.spot.y + hangsBelow(chosen.pins.length, fontScale);
  let joining = clusters.filter((cluster) => hides(chosen, cluster));
  let rest = clusters;
  let under: Cluster | null = null;
  while (joining.length > 0) {
    const taken = new Set(joining);
    rest = rest.filter((cluster) => !taken.has(cluster));
    const pins: GroupPin[] = [...(under?.pins ?? []), ...joining.flatMap((cluster) => cluster.pins)];
    const size = roundPinSize(`+${pins.length}`, fontScale);
    const shape = roundShape({ x: chosen.spot.x, y: top + size / 2 }, size);
    under = { pins, at: chosen.at, spot: chosen.spot, shape };
    joining = rest.filter((cluster) => overlaps(shape, cluster.shape));
  }
  return { under, rest };
}

// What to draw for these pins at a zoom: every pin is in exactly one mark, in the order of the marks' first members.
// Pins that would cover each other share a mark. The chosen ones have a mark of their own that nothing joins.
export function groupPins(
  pins: readonly GroupPin[],
  chosenIds: readonly string[],
  zoom: number,
  fontScale: number,
): Mark[] {
  const order = new Map(pins.map((pin, index) => [pin.id, index]));
  const inOrder = (pin: GroupPin) => order.get(pin.id) ?? 0;

  // Pins at one spot are always the closest and always overlap, so they start together. Going by id makes equally close
  // pins join the same way whatever order they come in.
  const wanted = new Set(chosenIds);
  const chosenPins: GroupPin[] = [];
  const spots = new Map<string, GroupPin[]>();
  for (const pin of [...pins].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    if (wanted.has(pin.id)) {
      chosenPins.push(pin);
      continue;
    }
    const key = `${pin.lat},${pin.lng}`;
    const sameSpot = spots.get(key);
    if (sameSpot) sameSpot.push(pin);
    else spots.set(key, [pin]);
  }
  const start = [...spots.values()].map((same) => clusterOf(same, same[0] as GroupPin, zoom, fontScale));
  const clusters = joinOverlapping(start, zoom, fontScale);

  const toMark = (cluster: Cluster, place: Place, chosen = false): Mark => ({
    ids: [...cluster.pins].sort((a, b) => inOrder(a) - inOrder(b)).map((pin) => pin.id),
    lat: cluster.at.lat,
    lng: cluster.at.lng,
    chosen,
    place,
  });
  const placeOf = (cluster: Cluster): Place => (cluster.pins.length === 1 ? "pill" : "round");

  const marks: Mark[] = [];
  let rest = clusters;
  const [firstChosen, ...otherChosen] = chosenPins.map((pin) => clusterOf([pin], pin, zoom, fontScale, true));
  if (firstChosen) {
    const chosen = otherChosen.reduce(
      (all, one) => clusterOf([...all.pins, ...one.pins], averageOf(all, one), zoom, fontScale),
      firstChosen,
    );
    const hanging = hangUnder(chosen, clusters, fontScale);
    rest = hanging.rest;
    marks.push(toMark(chosen, placeOf(chosen), true));
    if (hanging.under) marks.push(toMark(hanging.under, "under"));
  }
  marks.push(...rest.map((cluster) => toMark(cluster, placeOf(cluster))));
  const firstOf = (mark: Mark) => order.get(mark.ids[0] as string) ?? 0;
  return marks.sort((a, b) => firstOf(a) - firstOf(b));
}

// The furthest zoom at which all the pins fit in the uncovered part of the map, with the middle of their spots in its
// middle. A pill stands above its spot, so its height and its tip are kept free at the top, and the same at the bottom.
function zoomToFit(pins: readonly GroupPin[], frame: MapFrame, fontScale: number): number {
  const spots = pins.map((pin) => worldPoint(pin, 0));
  const sizes = pins.map((pin) => pinSize(pin.text, false, fontScale));
  const spread = (values: number[]) => Math.max(...values) - Math.min(...values);
  const width = frame.width - Math.max(...sizes.map((size) => size.width));
  const tallest = Math.max(...sizes.map((size) => size.height)) + pinTip;
  const height = frame.height - frame.top - frame.bottom - 2 * tallest;
  return Math.min(
    Math.log2(Math.max(1, width) / spread(spots.map((spot) => spot.x))),
    Math.log2(Math.max(1, height) / spread(spots.map((spot) => spot.y))),
  );
}

// The zoom that pulls the members of a group apart: at least 1 further in, and no further than they all fit on screen.
// null when zooming can't help, because the map is all the way in or the members would still be one round pin there.
export function zoomToSeparate(
  members: readonly GroupPin[],
  zoom: number,
  frame: MapFrame,
  fontScale: number,
): number | null {
  if (zoom >= maxMapZoom - 0.01) return null;
  if (members.length !== 1 && groupPins(members, [], maxMapZoom, fontScale).length <= 1) return null;

  const anyOverlap = (at: number) => {
    const shapes = members.map((pin) => pillShape(worldPoint(pin, at), pinSize(pin.text, false, fontScale)));
    return shapes.some((shape, i) => shapes.slice(i + 1).some((other) => overlaps(shape, other)));
  };
  // The answer lies between these two. Pins only move apart while zooming in, so halving finds it.
  let tooFarOut = Math.min(zoom + 1, maxMapZoom);
  if (!anyOverlap(tooFarOut)) return tooFarOut;
  const least = tooFarOut;
  let apart = maxMapZoom;
  if (!anyOverlap(apart)) {
    while (apart - tooFarOut > 0.0001) {
      const between = (tooFarOut + apart) / 2;
      if (anyOverlap(between)) tooFarOut = between;
      else apart = between;
    }
  }
  return Math.max(least, Math.min(apart, zoomToFit(members, frame, fontScale)));
}
