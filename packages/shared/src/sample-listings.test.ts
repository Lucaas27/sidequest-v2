import { describe, expect, it } from "vitest";
import { Listing, Town } from "./listing.ts";
import { sampleListings, sampleNow, sampleTowns } from "./sample-listings.ts";

const listings = sampleListings();
const towns = sampleTowns();

// Straight-line distance in km, only to check which town a sample listing belongs to.
function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

function nearestTown(l: Listing): string {
  return [...towns].sort((a, b) => km(l, a) - km(l, b))[0].slug;
}

const byTitle = (title: string) => {
  const found = listings.find((l) => l.title === title);
  if (!found) throw new Error(`missing sample listing: ${title}`);
  return found;
};

describe("sampleNow", () => {
  it("is Friday 18 December 2026 at 18:00 UK time", () => {
    expect(sampleNow).toBe("2026-12-18T18:00:00+00:00");
    expect(new Date(sampleNow).toISOString()).toBe("2026-12-18T18:00:00.000Z");
  });
});

describe("sampleTowns", () => {
  it("has the eight big towns with real centre coordinates", () => {
    expect(towns.map((t) => t.slug).sort()).toEqual(
      ["birmingham", "bristol", "edinburgh", "glasgow", "leeds", "liverpool", "london", "manchester"].sort(),
    );
    for (const t of towns) expect(Town.safeParse(t).success).toBe(true);
    const leeds = towns.find((t) => t.slug === "leeds");
    expect(leeds?.lat).toBeCloseTo(53.8, 1);
    expect(leeds?.lng).toBeCloseTo(-1.55, 1);
  });
});

describe("sampleListings", () => {
  it("every item passes the shared listing check", () => {
    for (const l of listings) {
      const result = Listing.safeParse(l);
      expect(result.error?.issues ?? [], l.id).toEqual([]);
    }
  });

  it("gives every item its own id", () => {
    const ids = listings.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("has about 40 Leeds listings and 3 to 5 in each other town", () => {
    const counts = new Map<string, number>();
    for (const l of listings) counts.set(nearestTown(l), (counts.get(nearestTown(l)) ?? 0) + 1);
    expect(counts.get("leeds")).toBeGreaterThanOrEqual(38);
    expect(counts.get("leeds")).toBeLessThanOrEqual(45);
    for (const t of towns.filter((t) => t.slug !== "leeds")) {
      expect(counts.get(t.slug), t.slug).toBeGreaterThanOrEqual(3);
      expect(counts.get(t.slug), t.slug).toBeLessThanOrEqual(5);
    }
    for (const l of listings) expect(km(l, towns.find((t) => t.slug === nearestTown(l)) ?? l), l.id).toBeLessThan(40);
  });

  it("has exactly three Leeds listings with no confirmed date, and they carry no start time", () => {
    const undated = listings.filter((l) => !l.dateConfirmed);
    expect(undated.filter((l) => nearestTown(l) === "leeds").map((l) => l.title)).toEqual(
      expect.arrayContaining([
        "Kirkstall Abbey winter light trail",
        "Riverside street food weekend",
        "Roundhay Park open-air cinema",
      ]),
    );
    expect(undated.filter((l) => nearestTown(l) === "leeds")).toHaveLength(3);
    for (const l of undated) expect(l.start).toBeNull();
  });

  it("has several listings that repeat every week", () => {
    expect(listings.filter((l) => l.recurring !== null).length).toBeGreaterThanOrEqual(4);
    expect(byTitle("Fresh Faces comedy night").recurring).toEqual({ every: "week", day: "tue", time: "20:00" });
  });

  it("has free, family, accessible and adults-only items, and free means a price of 0", () => {
    for (const label of ["free", "family", "accessible", "adultsOnly"] as const) {
      expect(
        listings.some((l) => l.labels.includes(label)),
        label,
      ).toBe(true);
    }
    for (const l of listings) expect(l.labels.includes("free"), l.id).toBe(l.priceGBP === 0);
  });

  it("covers every mood", () => {
    for (const mood of [
      "chilled",
      "lively",
      "outdoorsy",
      "somethingNew",
      "familyFun",
      "cultured",
      "foodDrink",
    ] as const) {
      expect(listings.filter((l) => l.moods.includes(mood)).length, mood).toBeGreaterThanOrEqual(3);
    }
  });

  it("tags the street food, cocktail and night market listings as Food & drink", () => {
    for (const title of [
      "Riverside street food weekend",
      "Leeds street food tasting tour",
      "Christmas cocktail masterclass",
      "Christmas Night Market and Live Folk",
    ]) {
      const listing = listings.find((l) => l.title === title);
      expect(listing?.moods, title).toContain("foodDrink");
    }
  });

  it("has several listings added in the week before now", () => {
    const weekAgo = new Date(sampleNow).getTime() - 7 * 24 * 3600 * 1000;
    const fresh = listings.filter((l) => {
      const t = new Date(l.addedAt).getTime();
      return t >= weekAgo && t <= new Date(sampleNow).getTime();
    });
    expect(fresh.length).toBeGreaterThanOrEqual(4);
    for (const title of [
      "Late opening: winter print fair",
      "Ice rink in Millennium Square",
      "Kids science Saturday: space",
      "Fresh Faces comedy night",
    ]) {
      expect(fresh.map((l) => l.title)).toContain(title);
    }
  });

  it("gives every dated outdoor listing a sample forecast", () => {
    const outdoor = listings.filter((l) => l.outdoor && l.dateConfirmed);
    expect(outdoor.length).toBeGreaterThanOrEqual(4);
    for (const l of outdoor) expect(l.forecast, l.id).toBeDefined();
  });

  it("has https Book links and https photos", () => {
    for (const l of listings) {
      expect(l.bookUrl.startsWith("https://"), l.id).toBe(true);
      expect(l.photo.startsWith("https://images.unsplash.com/"), l.id).toBe(true);
    }
  });

  it("has a Leeds listing on every day from Friday to Thursday", () => {
    const days = new Set(
      listings.filter((l) => nearestTown(l) === "leeds" && l.start).map((l) => (l.start as string).slice(0, 10)),
    );
    for (const d of ["18", "19", "20", "21", "22", "23", "24"]) expect(days.has(`2026-12-${d}`), d).toBe(true);
  });
});

describe("the Leeds listings from the mockups", () => {
  it("has the lantern walk at 19:30 for £14, as on the details screen", () => {
    const walk = byTitle("Ghosts of Old Leeds lantern walk");
    expect(walk).toMatchObject({
      source: "viator",
      start: "2026-12-18T19:30:00+00:00",
      end: "2026-12-18T21:00:00+00:00",
      dateConfirmed: true,
      priceGBP: 14,
      priceFrom: false,
      priceNote: "per adult",
      labels: ["adultsOnly"],
      outdoor: true,
      ages: "Ages 16 and over",
      meetingPoint: "Meets outside Leeds Minster",
      forecast: { tempC: 6, summary: "At 19:30: dry, light wind. Wrap up warm." },
    });
    expect(walk.description).toContain("lantern-carrying guide");
  });

  it.each([
    ["Late opening: winter print fair", "2026-12-18T18:00:00+00:00", 0, ["free", "accessible"]],
    ["Ice rink in Millennium Square", "2026-12-18T10:00:00+00:00", 9, ["family"]],
    ["Kids science Saturday: space", "2026-12-19T11:00:00+00:00", 0, ["free", "family", "accessible"]],
    ["Fresh Faces comedy night", "2026-12-22T20:00:00+00:00", 5, ["adultsOnly"]],
    ["Christmas Night Market and Live Folk", "2026-12-18T17:00:00+00:00", 0, ["free", "family"]],
    ["Late jazz at the Cellar Room", "2026-12-18T21:00:00+00:00", 8, ["adultsOnly"]],
    ["Relaxed panto: Jack and the Beanstalk", "2026-12-19T14:00:00+00:00", 12, ["family", "accessible"]],
    ["Yorkshire Dales day trip from Leeds", "2026-12-19T08:30:00+00:00", 49, []],
  ])("has %s with the mockup time, price and labels", (title, start, price, labels) => {
    expect(byTitle(title)).toMatchObject({ start, priceGBP: price, labels });
  });

  it("ends the ice rink at 22:00 and marks the panto price as 'from'", () => {
    expect(byTitle("Ice rink in Millennium Square").end).toBe("2026-12-18T22:00:00+00:00");
    expect(byTitle("Relaxed panto: Jack and the Beanstalk").priceFrom).toBe(true);
    expect(byTitle("Roundhay Park open-air cinema")).toMatchObject({ priceGBP: 11, priceFrom: true });
  });
});

describe("Listing check", () => {
  const good = () => structuredClone(byTitle("Ghosts of Old Leeds lantern walk"));

  it("rejects an http photo or Book link", () => {
    expect(Listing.safeParse({ ...good(), photo: "http://example.com/a.jpg" }).success).toBe(false);
    expect(Listing.safeParse({ ...good(), bookUrl: "http://example.com" }).success).toBe(false);
  });

  it("rejects a start time without a UK offset", () => {
    expect(Listing.safeParse({ ...good(), start: "2026-12-18T19:30:00" }).success).toBe(false);
    expect(Listing.safeParse({ ...good(), start: "2026-12-18T19:30:00+05:00" }).success).toBe(false);
  });

  it("rejects a confirmed date with no start, and an end before the start", () => {
    expect(Listing.safeParse({ ...good(), start: null, end: null }).success).toBe(false);
    expect(Listing.safeParse({ ...good(), end: "2026-12-18T19:00:00+00:00" }).success).toBe(false);
  });

  it("rejects an unknown label, mood or source, and a negative price", () => {
    expect(Listing.safeParse({ ...good(), labels: ["cheap"] }).success).toBe(false);
    expect(Listing.safeParse({ ...good(), moods: ["sleepy"] }).success).toBe(false);
    expect(Listing.safeParse({ ...good(), source: "ticketmaster" }).success).toBe(false);
    expect(Listing.safeParse({ ...good(), priceGBP: -1 }).success).toBe(false);
  });
});
