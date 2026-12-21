import { describe, expect, it } from "vitest";
import { ukTowns } from "./index.ts";
import { Town } from "./listing.ts";
import { sampleTowns } from "./sample-listings.ts";

describe("ukTowns", () => {
  const towns = ukTowns();

  it("lists about thirty towns, each a valid Town", () => {
    expect(towns.length).toBeGreaterThanOrEqual(28);
    expect(towns.length).toBeLessThanOrEqual(40);
    for (const t of towns) expect(Town.safeParse(t).error?.issues ?? [], t.slug).toEqual([]);
  });

  it("has unique slugs and unique names", () => {
    expect(new Set(towns.map((t) => t.slug)).size).toBe(towns.length);
    expect(new Set(towns.map((t) => t.name)).size).toBe(towns.length);
  });

  it("includes every sample town with the same slug, name and centre", () => {
    for (const s of sampleTowns()) expect(towns).toContainEqual(s);
  });

  it("keeps every town inside the UK", () => {
    for (const t of towns) {
      expect(t.lat, t.slug).toBeGreaterThan(49.8);
      expect(t.lat, t.slug).toBeLessThan(60.9);
      expect(t.lng, t.slug).toBeGreaterThan(-8.3);
      expect(t.lng, t.slug).toBeLessThan(1.8);
    }
  });

  it("covers all four nations", () => {
    const slugs = towns.map((t) => t.slug);
    for (const s of ["london", "cardiff", "edinburgh", "belfast"]) expect(slugs).toContain(s);
  });
});
