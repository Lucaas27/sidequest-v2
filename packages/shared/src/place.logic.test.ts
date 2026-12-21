import { describe, expect, it } from "vitest";
import { centralLondon, distanceKm, measureFrom, nearestTown, origin, townsNearestFirst } from "./place.logic.ts";
import { sampleTowns } from "./sample-listings.ts";

const leeds = { lat: 53.7997, lng: -1.5492 };

describe("distanceKm", () => {
  it("is 0 from a place to itself", () => {
    expect(distanceKm(leeds, leeds)).toBe(0);
  });

  it("measures one degree of latitude as 111.2 km", () => {
    expect(distanceKm({ lat: 50, lng: 0 }, { lat: 51, lng: 0 })).toBe(111.2);
  });

  it("gives Leeds to central London as about 270 km, rounded to one decimal", () => {
    const km = distanceKm(leeds, centralLondon);
    expect(km).toBeGreaterThan(265);
    expect(km).toBeLessThan(275);
    expect(Math.round(km * 10) / 10).toBe(km);
  });

  it("is the same in both directions", () => {
    expect(distanceKm(leeds, centralLondon)).toBe(distanceKm(centralLondon, leeds));
  });
});

describe("origin", () => {
  it("falls back to central London when location is off", () => {
    expect(origin(null)).toEqual({ lat: 51.5072, lng: -0.1276 });
  });

  it("uses the person's location when it is on", () => {
    expect(origin(leeds)).toEqual(leeds);
  });

  it("measures distances from central London when location is off", () => {
    expect(distanceKm(origin(null), centralLondon)).toBe(0);
    expect(distanceKm(origin(null), leeds)).toBe(distanceKm(centralLondon, leeds));
  });
});

describe("townsNearestFirst", () => {
  it("puts Leeds first for someone standing in Leeds", () => {
    const towns = townsNearestFirst(sampleTowns(), origin({ lat: 53.7965, lng: -1.5478 }));
    expect(towns[0]?.slug).toBe("leeds");
    expect(towns[1]?.slug).toBe("manchester");
  });

  it("puts London first when location is off", () => {
    expect(townsNearestFirst(sampleTowns(), origin(null))[0]?.slug).toBe("london");
  });

  it("keeps every town and runs nearest to farthest", () => {
    const here = origin(leeds);
    const towns = townsNearestFirst(sampleTowns(), here);
    expect(towns).toHaveLength(sampleTowns().length);
    const kms = towns.map((t) => distanceKm(here, t));
    expect([...kms].sort((a, b) => a - b)).toEqual(kms);
  });

  it("does not change the list it was given", () => {
    const towns = sampleTowns();
    const before = towns.map((t) => t.slug);
    townsNearestFirst(towns, origin(leeds));
    expect(towns.map((t) => t.slug)).toEqual(before);
  });
});

describe("nearestTown", () => {
  it("gives the town whose centre is closest to the point", () => {
    expect(nearestTown({ lat: 53.8, lng: -1.55 }, sampleTowns())?.slug).toBe("leeds");
    expect(nearestTown({ lat: 51.45, lng: -2.6 }, sampleTowns())?.slug).toBe("bristol");
  });

  it("gives null when there are no towns", () => {
    expect(nearestTown(leeds, [])).toBeNull();
  });
});

describe("measureFrom", () => {
  it("is the phone only when it is in the chosen town, otherwise the town centre", () => {
    const towns = sampleTowns();
    const leedsTown = towns.find((t) => t.slug === "leeds");
    const london = towns.find((t) => t.slug === "london");
    if (!leedsTown || !london) throw new Error("sample towns changed");
    const inLeeds = { lat: 53.81, lng: -1.56 };
    expect(measureFrom(leedsTown, inLeeds, towns)).toEqual(inLeeds);
    expect(measureFrom(london, inLeeds, towns)).toEqual({ lat: london.lat, lng: london.lng });
    expect(measureFrom(leedsTown, null, towns)).toEqual({ lat: leedsTown.lat, lng: leedsTown.lng });
  });
});
