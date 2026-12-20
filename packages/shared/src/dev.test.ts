import { describe, expect, it, test } from "vitest";
import { fakeListings, itemsForState, listingsForState } from "./dev.ts";
import { Listing } from "./listing.ts";

test("jump-to-state gives empty, few and many item lists", () => {
  expect(itemsForState("empty")).toEqual([]);
  expect(itemsForState("few")).toHaveLength(3);
  expect(itemsForState("many")).toHaveLength(50);
});

test("generated items are valid and stable", () => {
  expect(itemsForState("many")[0]).toEqual(itemsForState("many")[0]);
  expect(itemsForState("many")[0].title.length).toBeGreaterThan(0);
});

describe("fake listings for jump-to-state", () => {
  it("gives empty, few and many listing lists", () => {
    expect(listingsForState("empty")).toEqual([]);
    expect(listingsForState("few")).toHaveLength(3);
    expect(listingsForState("many")).toHaveLength(50);
  });

  it("makes listings that pass the shared listing check, with their own ids", () => {
    const many = listingsForState("many");
    for (const l of many) expect(Listing.safeParse(l).error?.issues ?? [], l.id).toEqual([]);
    expect(new Set(many.map((l) => l.id)).size).toBe(many.length);
  });

  it("is stable and mixes undated, weekly, free and adults-only listings", () => {
    expect(fakeListings(50)).toEqual(fakeListings(50));
    const many = listingsForState("many");
    expect(many.some((l) => !l.dateConfirmed)).toBe(true);
    expect(many.some((l) => l.recurring !== null)).toBe(true);
    expect(many.some((l) => l.labels.includes("free"))).toBe(true);
    expect(many.some((l) => l.labels.includes("adultsOnly"))).toBe(true);
  });
});
