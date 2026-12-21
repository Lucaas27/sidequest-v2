import { describe, expect, it } from "vitest";
import {
  areaName,
  defaultMapSize,
  inView,
  type MapView,
  mapPxPerKm,
  panView,
  pinBoxHeight,
  pinBoxWidth,
  pinText,
  project,
  spreadPins,
  viewAround,
} from "./map.logic.ts";
import { sampleListings, sampleTowns } from "./sample-listings.ts";

const leeds = { slug: "leeds", name: "Leeds", lat: 53.7997, lng: -1.5492 };
const view: MapView = { center: { lat: leeds.lat, lng: leeds.lng }, width: 400, height: 600, pxPerKm: 100 };
const byId = (id: string) => {
  const found = sampleListings().find((l) => l.id === id);
  if (!found) throw new Error(`no sample listing ${id}`);
  return found;
};

describe("project", () => {
  it("puts the view's centre in the middle of the screen", () => {
    expect(project(leeds.lat, leeds.lng, view)).toEqual({ x: 200, y: 300 });
  });

  it("puts places north higher up and places east further right", () => {
    const north = project(leeds.lat + 0.01, leeds.lng, view);
    const east = project(leeds.lat, leeds.lng + 0.01, view);
    expect(north.x).toBeCloseTo(200);
    expect(north.y).toBeLessThan(300);
    expect(east.x).toBeGreaterThan(200);
    expect(east.y).toBeCloseTo(300);
  });

  it("uses the scale in points per km", () => {
    // 0.01 degrees of latitude is about 1.11 km, so 111 points at 100 points per km.
    expect(300 - project(leeds.lat + 0.01, leeds.lng, view).y).toBeCloseTo(111.2, 0);
  });

  it("shrinks degrees of longitude away from the equator", () => {
    const eastPoints = project(leeds.lat, leeds.lng + 0.01, view).x - 200;
    const northPoints = 300 - project(leeds.lat + 0.01, leeds.lng, view).y;
    expect(eastPoints / northPoints).toBeCloseTo(Math.cos((leeds.lat * Math.PI) / 180), 2);
  });
});

describe("viewAround", () => {
  it("centres on the town at the map's usual scale and a phone-sized screen", () => {
    expect(viewAround(leeds)).toEqual({
      center: { lat: leeds.lat, lng: leeds.lng },
      ...defaultMapSize,
      pxPerKm: mapPxPerKm,
    });
  });

  it("takes the real size of the map when it is known", () => {
    expect(viewAround(leeds, { width: 320, height: 500 })).toMatchObject({ width: 320, height: 500 });
  });

  it("shows every sample result of the Leeds Friday evening on screen", () => {
    const ids = [
      "lds-millennium-ice-rink",
      "lds-christmas-night-market",
      "lds-winter-print-fair",
      "lds-cocktail-masterclass",
      "lds-ghosts-lantern-walk",
      "lds-cellar-room-jazz",
      "lds-belgrave-disco",
    ];
    const listings = ids.map(byId);
    expect(inView(listings, viewAround(leeds))).toHaveLength(ids.length);
  });
});

describe("panView", () => {
  it("dragging moves the map with the finger, so the old centre ends up under it", () => {
    const moved = panView(view, 50, -30);
    const oldCentre = project(view.center.lat, view.center.lng, moved);
    expect(oldCentre.x).toBeCloseTo(250);
    expect(oldCentre.y).toBeCloseTo(270);
  });

  it("dragging to the left looks further east", () => {
    expect(panView(view, -100, 0).center.lng).toBeGreaterThan(view.center.lng);
  });

  it("keeps the size and scale", () => {
    expect(panView(view, 10, 10)).toMatchObject({ width: 400, height: 600, pxPerKm: 100 });
  });
});

describe("inView", () => {
  const near = { ...byId("lds-ghosts-lantern-walk") };
  const far = { ...byId("lds-ghosts-lantern-walk"), id: "far", lat: leeds.lat + 0.1 };

  it("keeps listings whose point is on screen and leaves the rest out", () => {
    expect(inView([near, far], view).map((l) => l.id)).toEqual(["lds-ghosts-lantern-walk"]);
  });

  it("finds the far one once the map has been dragged to it", () => {
    const northwards = panView(view, 0, 0.1 * 111.2 * 100);
    expect(inView([near, far], northwards).map((l) => l.id)).toEqual(["far"]);
  });

  it("keeps the order it was given", () => {
    const a = { ...near, id: "a" };
    const b = { ...near, id: "b" };
    expect(inView([b, a], view).map((l) => l.id)).toEqual(["b", "a"]);
  });
});

describe("pinText", () => {
  it("shows the price in whole pounds", () => {
    expect(pinText(byId("lds-ghosts-lantern-walk"))).toBe("£14");
  });

  it("shows Free for free listings, even when the note says Free entry", () => {
    const free = byId("lds-christmas-night-market");
    expect(pinText(free)).toBe("Free");
    expect(pinText({ ...free, priceNote: "Free entry" })).toBe("Free");
  });

  it("shows From for a lowest price", () => {
    expect(pinText({ ...byId("lds-ghosts-lantern-walk"), priceGBP: 12, priceFrom: true })).toBe("From £12");
  });

  it("keeps pence when there are any", () => {
    expect(pinText({ ...byId("lds-ghosts-lantern-walk"), priceGBP: 7.5 })).toBe("£7.50");
  });
});

describe("areaName", () => {
  const listings = sampleListings();

  it("calls the middle of town the city centre", () => {
    expect(areaName(viewAround(leeds), leeds, listings)).toBe("Leeds city centre");
  });

  it("names the area of the nearest listing once the map is moved away from the centre", () => {
    const kirkstall = listings.find((l) => l.area === "Kirkstall");
    expect(kirkstall).toBeDefined();
    if (!kirkstall) return;
    const there = { ...view, center: { lat: kirkstall.lat, lng: kirkstall.lng } };
    expect(areaName(there, leeds, listings)).toBe("Kirkstall");
  });

  it("falls back to the town name far from any listing", () => {
    const empty = { ...view, center: { lat: leeds.lat + 1, lng: leeds.lng } };
    expect(areaName(empty, leeds, listings)).toBe("Leeds");
  });

  it("works for every sample town", () => {
    for (const town of sampleTowns()) {
      expect(areaName(viewAround(town), town, listings)).toBe(`${town.name} city centre`);
    }
  });
});

describe("spreadPins", () => {
  const overlaps = (a: { x: number; y: number; text: string }, b: { x: number; y: number; text: string }) => {
    const wa = pinBoxWidth(a.text);
    const wb = pinBoxWidth(b.text);
    return Math.abs(a.x - b.x) < (wa + wb) / 2 && Math.abs(a.y - b.y) < pinBoxHeight;
  };

  it("leaves pins that do not touch where they are", () => {
    const pins = [
      { id: "a", text: "£14", x: 50, y: 100 },
      { id: "b", text: "Free", x: 250, y: 300 },
    ];
    expect(spreadPins(pins)).toEqual(pins);
  });

  it("moves pins off each other so every one can be tapped", () => {
    const pins = [
      { id: "a", text: "£14", x: 200, y: 300 },
      { id: "b", text: "£8", x: 210, y: 305 },
      { id: "c", text: "Free", x: 195, y: 298 },
    ];
    const spread = spreadPins(pins);
    expect(spread.map((p) => p.id)).toEqual(["a", "b", "c"]);
    for (const p of spread) for (const q of spread) if (p !== q) expect(overlaps(p, q)).toBe(false);
  });

  it("keeps the first pin exactly on its spot, so the chosen one can go first", () => {
    const spread = spreadPins([
      { id: "a", text: "£14", x: 200, y: 300 },
      { id: "b", text: "£8", x: 200, y: 300 },
    ]);
    expect(spread[0]).toMatchObject({ x: 200, y: 300 });
  });

  it("sizes a pin by its text, at least a 44 point touch target", () => {
    expect(pinBoxWidth("£8")).toBe(44);
    expect(pinBoxWidth("From £12")).toBeGreaterThan(pinBoxWidth("£14"));
  });
});
