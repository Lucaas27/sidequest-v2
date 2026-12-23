// Developer-only fake data. Reached only through the "@app/shared/dev" subpath, so production bundles that do not import it never contain it.
import type { LatLng, Listing, ListingLabel, Mood } from "./listing.ts";
import { ukDate } from "./phone-state.logic.ts";
import type { SampleItem } from "./sample.ts";
import { toUkDateTime, ukDateTimeFromWallClock } from "./uk-time.logic.ts";

export type DevState = "empty" | "few" | "many";
export const devStates: DevState[] = ["empty", "few", "many"];
const stateCounts: Record<DevState, number> = { empty: 0, few: 3, many: 50 };

// Deterministic fake items, so a screenshot or a Maestro run looks the same every time.
// Kept until the template home screens are removed.
export function fakeItems(count: number): SampleItem[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `fake-${i + 1}`,
    title: `Fake item ${i + 1}`,
    note: i % 2 === 0 ? `Note for item ${i + 1}` : undefined,
  }));
}

export function itemsForState(state: DevState): SampleItem[] {
  return fakeItems(stateCounts[state]);
}

const fakeMoods: Mood[] = ["chilled", "lively", "outdoorsy", "somethingNew", "familyFun", "cultured", "foodDrink"];
const fakeLabels: ListingLabel[][] = [["free", "family"], ["adultsOnly"], ["accessible"], []];

// Deterministic fake listings around central Leeds, spread over the sample week (Fri 18 to Thu 24 December 2026).
// Every 7th has no confirmed date and every 5th repeats weekly. With 50 of them, some of the Friday's stand close enough
// to share a round pin on the Map.
export function fakeListings(count: number): Listing[] {
  return Array.from({ length: count }, (_, i) => {
    const n = i + 1;
    const labels = fakeLabels[i % fakeLabels.length];
    const undated = n % 7 === 0;
    const day = 18 + (i % 7);
    const hour = String(10 + (i % 12)).padStart(2, "0");
    const outdoor = i % 3 === 0;
    const listing: Listing = {
      id: `fake-listing-${n}`,
      source: i % 2 === 0 ? "skiddle" : "viator",
      title: `Fake listing ${n}`,
      photo: `https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=1200&q=80&sig=${n}`,
      start: undated ? null : `2026-12-${day}T${hour}:00:00+00:00`,
      end: undated ? null : `2026-12-${day}T${hour}:45:00+00:00`,
      dateConfirmed: !undated,
      recurring: !undated && n % 5 === 0 ? { every: "week", day: "fri", time: `${hour}:00` } : null,
      priceGBP: labels.includes("free") ? 0 : 5 + (i % 30),
      priceFrom: i % 4 === 1,
      priceNote: i % 4 === 1 ? "per adult" : null,
      lat: 53.7997 + ((i % 10) - 5) * 0.002,
      lng: -1.5492 + ((i % 9) - 4) * 0.003,
      venue: `Fake venue ${(i % 8) + 1}`,
      area: "City centre",
      labels,
      moods: [fakeMoods[i % fakeMoods.length]],
      outdoor,
      ages: labels.includes("adultsOnly") ? "Ages 18 and over" : null,
      meetingPoint: null,
      description: `Description for fake listing ${n}.`,
      addedAt: `2026-12-${String(1 + (i % 17)).padStart(2, "0")}T09:00:00+00:00`,
      bookUrl: `https://example.com/book/fake-listing-${n}`,
    };
    if (outdoor && !undated) listing.forecast = { tempC: 4 + (i % 5), summary: "Dry and cold." };
    return listing;
  });
}

export function listingsForState(state: DevState): Listing[] {
  return fakeListings(stateCounts[state]);
}

// The listings of design/map-group.html: three at one spot, two close together, and some on their own. Places are in
// km east and north of the point.
type GroupItem = { id: string; title: string; venue: string; time: string; price: number; east: number; north: number };
const cellarRoom = { venue: "The Cellar Room", east: -0.05, north: -0.5 };
const groupItems: GroupItem[] = [
  { id: "group-vinyl", title: "Vinyl and mince pies", time: "18:30", price: 0, ...cellarRoom },
  { id: "group-jazz", title: "Late jazz at the Cellar Room", time: "21:00", price: 8, ...cellarRoom },
  { id: "group-decks", title: "Open decks night", time: "22:30", price: 5, ...cellarRoom },
  { id: "group-print", title: "Print fair", venue: "The Paper Hall", time: "18:00", price: 7, east: -0.55, north: 0.2 },
  {
    id: "group-poems",
    title: "Poems by the fire",
    venue: "The Snug",
    time: "19:00",
    price: 4,
    east: -0.51,
    north: 0.23,
  },
  { id: "group-rink", title: "Ice rink", venue: "Market Square", time: "19:30", price: 9, east: -0.58, north: 0.6 },
  { id: "group-disco", title: "Rooftop disco", venue: "The Top Floor", time: "20:00", price: 6, east: 0.2, north: 0.4 },
  {
    id: "group-choir",
    title: "Carols in the arcade",
    venue: "The Arcade",
    time: "19:00",
    price: 0,
    east: 0.2,
    north: -0.2,
  },
  {
    id: "group-walk",
    title: "Lantern walk",
    venue: "The Old Gate",
    time: "19:30",
    price: 14,
    east: 0.37,
    north: -0.47,
  },
];

// The ids of the three at one spot.
export const groupSpot: string[] = ["group-vinyl", "group-jazz", "group-decks"];

const twoHours = 2 * 3_600_000;

// Fake listings for the Map's list of several sidequests at one spot, on the UK day of now and around a point. Late in
// the evening the ones that would be over last another hour, so all of them are always under Today.
export function groupListings(now: Date | string, center: LatLng): Listing[] {
  const nowMs = new Date(now).getTime();
  const kmPerDegree = 111.2;
  return groupItems.map(({ id, title, venue, time, price, east, north }) => {
    const start = ukDateTimeFromWallClock(`${ukDate(now)}T${time}`) as string;
    const end = Math.max(Date.parse(start) + twoHours, nowMs + twoHours / 2);
    return {
      id,
      source: "skiddle",
      title,
      photo: "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=1200&q=80",
      start,
      end: toUkDateTime(new Date(end)),
      dateConfirmed: true,
      recurring: null,
      priceGBP: price,
      priceFrom: false,
      priceNote: null,
      lat: center.lat + north / kmPerDegree,
      lng: center.lng + east / (kmPerDegree * Math.cos((center.lat * Math.PI) / 180)),
      venue,
      area: "City centre",
      labels: price === 0 ? ["free"] : [],
      moods: ["lively"],
      outdoor: false,
      ages: null,
      meetingPoint: null,
      description: `Description for ${title}.`,
      addedAt: toUkDateTime(new Date(nowMs - 86_400_000)),
      bookUrl: `https://example.com/book/${id}`,
    };
  });
}
