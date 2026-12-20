import { describe, expect, it } from "vitest";
import { Listing } from "./listing.ts";
import { sortListings } from "./order.logic.ts";
import { distanceKm, origin } from "./place.logic.ts";
import { sampleListings } from "./sample-listings.ts";

const leeds = origin({ lat: 53.7997, lng: -1.5492 });
const base = sampleListings().find((l) => l.start !== null && l.recurring === null);
if (!base) throw new Error("sample data needs a dated listing");

// A valid listing at a given time and distance north of central Leeds.
function at(id: string, start: string | null, kmNorth: number): Listing {
  return Listing.parse({
    ...base,
    id,
    start,
    end: null,
    dateConfirmed: start !== null,
    recurring: null,
    forecast: undefined,
    lat: leeds.lat + kmNorth / 111.2,
    lng: leeds.lng,
  });
}

const ids = (ls: Listing[]) => ls.map((l) => l.id);

describe("sortListings", () => {
  it("runs in order of start time", () => {
    const ls = [
      at("late", "2026-12-18T21:00:00+00:00", 1),
      at("early", "2026-12-18T17:00:00+00:00", 1),
      at("mid", "2026-12-18T19:30:00+00:00", 1),
    ];
    expect(ids(sortListings(ls, leeds))).toEqual(["early", "mid", "late"]);
  });

  it("compares the moment, not the text, across UK offsets", () => {
    const ls = [
      at("summer-1100", "2026-07-01T11:00:00+01:00", 1),
      at("summer-1030-gmt", "2026-07-01T10:30:00+00:00", 1),
    ];
    // 10:30 GMT is 11:30 BST, so it comes after 11:00 BST.
    expect(ids(sortListings(ls, leeds))).toEqual(["summer-1100", "summer-1030-gmt"]);
  });

  it("puts the nearer one first when two start at the same time", () => {
    const ls = [
      at("far", "2026-12-18T19:30:00+00:00", 5),
      at("near", "2026-12-18T19:30:00+00:00", 0.5),
      at("middle", "2026-12-18T19:30:00+00:00", 2),
    ];
    expect(ids(sortListings(ls, leeds))).toEqual(["near", "middle", "far"]);
  });

  it("puts listings without a date last, nearest first among them", () => {
    const ls = [
      at("tbc-far", null, 6),
      at("tomorrow", "2026-12-19T14:00:00+00:00", 3),
      at("tbc-near", null, 1.6),
      at("tonight", "2026-12-18T19:30:00+00:00", 1),
    ];
    expect(ids(sortListings(ls, leeds))).toEqual(["tonight", "tomorrow", "tbc-near", "tbc-far"]);
  });

  it("measures from central London when location is off", () => {
    const ls = [at("leeds", null, 0), at("london", null, 0)].map((l, i) =>
      i === 1 ? { ...l, lat: 51.51, lng: -0.12 } : l,
    );
    expect(ids(sortListings(ls, origin(null)))).toEqual(["london", "leeds"]);
    expect(distanceKm(origin(null), ls[1] as Listing)).toBeLessThan(1);
  });

  it("does not change the list it was given", () => {
    const ls = [at("b", "2026-12-18T21:00:00+00:00", 1), at("a", "2026-12-18T17:00:00+00:00", 1)];
    sortListings(ls, leeds);
    expect(ids(ls)).toEqual(["b", "a"]);
  });

  it("keeps every sample listing", () => {
    expect(sortListings(sampleListings(), leeds)).toHaveLength(sampleListings().length);
  });
});
