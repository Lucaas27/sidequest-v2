import { describe, expect, it } from "vitest";
import { ListingsQuery, ListingsReply, listingsQueryFrom } from "./index.ts";
import { sampleListings, sampleNow } from "./sample-listings.ts";

const params = (s: string) => new URLSearchParams(s);

describe("listingsQueryFrom", () => {
  it("reads lat, lng and km from search params as numbers", () => {
    const result = listingsQueryFrom(params("lat=53.7997&lng=-1.5492&km=10"));
    expect(result.success).toBe(true);
    expect(result.data).toEqual({ lat: 53.7997, lng: -1.5492, km: 10 });
  });

  it("takes km at both ends of 1 to 50", () => {
    expect(listingsQueryFrom(params("lat=51.5&lng=-0.12&km=1")).success).toBe(true);
    expect(listingsQueryFrom(params("lat=51.5&lng=-0.12&km=50")).success).toBe(true);
    expect(listingsQueryFrom(params("lat=51.5&lng=-0.12&km=2.5")).data?.km).toBe(2.5);
  });

  it.each([
    ["missing everything", ""],
    ["missing km", "lat=51.5&lng=-0.12"],
    ["empty lat", "lat=&lng=-0.12&km=5"],
    ["blank lng", "lat=51.5&lng=%20&km=5"],
    ["words for a number", "lat=abc&lng=-0.12&km=5"],
    ["a number with junk after it", "lat=51.5x&lng=-0.12&km=5"],
    ["Infinity", "lat=Infinity&lng=-0.12&km=5"],
    ["NaN", "lat=NaN&lng=-0.12&km=5"],
    ["lat over 90", "lat=91&lng=-0.12&km=5"],
    ["lng under -180", "lat=51.5&lng=-181&km=5"],
    ["km of 0", "lat=51.5&lng=-0.12&km=0"],
    ["km under 1", "lat=51.5&lng=-0.12&km=0.5"],
    ["km over 50", "lat=51.5&lng=-0.12&km=51"],
    ["negative km", "lat=51.5&lng=-0.12&km=-5"],
  ])("rejects %s", (_name, query) => {
    expect(listingsQueryFrom(params(query)).success).toBe(false);
  });

  it("matches the ListingsQuery shape", () => {
    expect(ListingsQuery.safeParse({ lat: 51.5, lng: -0.12, km: 5 }).success).toBe(true);
    expect(ListingsQuery.safeParse({ lat: "51.5", lng: -0.12, km: 5 }).success).toBe(false);
  });
});

describe("ListingsReply", () => {
  it("accepts a reply built from the sample listings", () => {
    const reply = {
      listings: sampleListings(),
      fetchedAt: sampleNow,
      sources: { skiddle: "ok", viator: "off" },
    };
    const result = ListingsReply.safeParse(reply);
    expect(result.error?.issues ?? []).toEqual([]);
  });

  it("accepts an empty reply with a plain ISO time and a failed source", () => {
    const reply = { listings: [], fetchedAt: "2026-12-18T18:00:00.000Z", sources: { skiddle: "failed", viator: "ok" } };
    expect(ListingsReply.safeParse(reply).success).toBe(true);
  });

  it("rejects a bad source state, a missing source, a bad time or a bad listing", () => {
    const good = { listings: [], fetchedAt: sampleNow, sources: { skiddle: "ok", viator: "ok" } };
    expect(ListingsReply.safeParse({ ...good, sources: { skiddle: "maybe", viator: "ok" } }).success).toBe(false);
    expect(ListingsReply.safeParse({ ...good, sources: { skiddle: "ok" } }).success).toBe(false);
    expect(ListingsReply.safeParse({ ...good, fetchedAt: "18 Dec 2026" }).success).toBe(false);
    expect(ListingsReply.safeParse({ ...good, listings: [{ id: "nope" }] }).success).toBe(false);
  });
});
