// Developer-only fake data. Reached only through the "@app/shared/dev" subpath, so production bundles that do not import it never contain it.
import type { Listing, ListingLabel, Mood } from "./listing.ts";
import type { SampleItem } from "./sample.ts";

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
// Every 7th has no confirmed date and every 5th repeats weekly.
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
      lat: 53.7997 + ((i % 10) - 5) * 0.004,
      lng: -1.5492 + ((i % 9) - 4) * 0.006,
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
