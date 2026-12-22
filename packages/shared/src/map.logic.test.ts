import { describe, expect, it } from "vitest";
import {
  areaName,
  cameraForView,
  defaultMapSize,
  inView,
  type MapFrame,
  type MapView,
  mapPxPerKm,
  maxMapZoom,
  minMapZoom,
  panView,
  pinBoxHeight,
  pinBoxWidth,
  pinText,
  project,
  pxPerKmAt,
  spreadPins,
  viewAround,
  viewFromCamera,
  zoomFor,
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

// A phone's map with a short top bar and a tall bottom card: 390 by 480 points are left uncovered.
const frame: MapFrame = { width: 390, height: 800, top: 100, bottom: 220 };

describe("pxPerKmAt and zoomFor", () => {
  it("puts the usual scale at Leeds at about zoom 13.2", () => {
    expect(zoomFor(mapPxPerKm, leeds.lat)).toBeCloseTo(13.2, 1);
    expect(pxPerKmAt(13.2, leeds.lat)).toBeCloseTo(203.6, 1);
  });

  it("fits the whole equator in 512 points at zoom 0", () => {
    expect(pxPerKmAt(0, 0) * 40075.017).toBeCloseTo(512);
  });

  it("doubles the scale with each zoom, and shows more points per km further north", () => {
    expect(pxPerKmAt(14, leeds.lat) / pxPerKmAt(13, leeds.lat)).toBeCloseTo(2);
    expect(pxPerKmAt(13, 60) / pxPerKmAt(13, 0)).toBeCloseTo(2);
  });

  it("turns a scale back into the same zoom", () => {
    for (const lat of [-33.9, 0, 50.4, 57.1]) {
      for (const zoom of [8, 13.2, 18]) expect(zoomFor(pxPerKmAt(zoom, lat), lat)).toBeCloseTo(zoom, 8);
    }
  });
});

describe("viewFromCamera and cameraForView", () => {
  it("gives the size of the uncovered part and the scale at its centre", () => {
    const seen = viewFromCamera({ center: leeds, zoom: 13.2 }, frame);
    expect(seen).toMatchObject({ width: 390, height: 480 });
    expect(seen.pxPerKm).toBe(pxPerKmAt(13.2, seen.center.lat));
  });

  it("looks at the camera's own centre when the bars are even", () => {
    const seen = viewFromCamera({ center: leeds, zoom: 13.2 }, { ...frame, top: 150, bottom: 150 });
    expect(seen.center.lat).toBeCloseTo(leeds.lat, 9);
    expect(seen.center.lng).toBe(leeds.lng);
  });

  it("puts the camera's centre half the difference between the bars away, straight up or down", () => {
    // The middle of the whole map is 400 points down; the uncovered part starts under the top bar.
    for (const bars of [frame, { ...frame, top: 220, bottom: 100 }]) {
      for (const zoom of [10, 13.2, 17]) {
        const camera = { center: { lat: leeds.lat, lng: leeds.lng }, zoom };
        const point = project(camera.center.lat, camera.center.lng, viewFromCamera(camera, bars));
        expect(point.x).toBeCloseTo(195);
        expect(Math.abs(point.y + bars.top - 400)).toBeLessThan(0.5);
      }
    }
  });

  it("sees further north than the camera when the bottom card is the taller one", () => {
    expect(viewFromCamera({ center: leeds, zoom: 13.2 }, frame).center.lat).toBeGreaterThan(leeds.lat);
    expect(cameraForView(leeds, 13.2, frame).center.lat).toBeLessThan(leeds.lat);
  });

  it("comes back to the same centre and zoom, with uneven bars and at any zoom", () => {
    for (const bars of [frame, { ...frame, top: 300, bottom: 20 }]) {
      for (const zoom of [8, 10.5, 13.2, maxMapZoom]) {
        const camera = cameraForView(leeds, zoom, bars);
        const seen = viewFromCamera(camera, bars);
        expect(camera.zoom).toBe(zoom);
        expect(seen.center.lat).toBeCloseTo(leeds.lat, 9);
        expect(seen.center.lng).toBeCloseTo(leeds.lng, 9);

        const back = cameraForView(viewFromCamera({ center: leeds, zoom }, bars).center, zoom, bars);
        expect(back.center.lat).toBeCloseTo(leeds.lat, 9);
        expect(back.center.lng).toBeCloseTo(leeds.lng, 9);
      }
    }
  });

  it("keeps the height at 1 or more when the bars cover the whole map", () => {
    const covered = { width: 390, height: 300, top: 100, bottom: 220 };
    expect(viewFromCamera({ center: leeds, zoom: 13.2 }, covered).height).toBe(1);
  });
});

describe("how far the map zooms", () => {
  const halfDiagonalKm = (v: MapView) => Math.hypot(v.width, v.height) / 2 / v.pxPerKm;
  const sizes = [
    { width: 320, height: 300 },
    { width: 390, height: 480 },
    { width: 1024, height: 1100 },
  ];
  const at = (lat: number, size: { width: number; height: number }, zoom: number): MapView => ({
    center: { lat, lng: leeds.lng },
    ...size,
    pxPerKm: pxPerKmAt(zoom, lat),
  });

  it("zooms out until the corners are 50 km from the middle, and never further", () => {
    for (const lat of [50.4, leeds.lat, 57.1]) {
      for (const size of sizes) {
        const lowest = minMapZoom(at(lat, size, 13.2));
        expect(halfDiagonalKm(at(lat, size, lowest))).toBeCloseTo(50, 6);
        expect(halfDiagonalKm(at(lat, size, lowest + 0.01))).toBeLessThan(50);
        expect(halfDiagonalKm(at(lat, size, lowest - 0.01))).toBeGreaterThan(50);
      }
    }
  });

  it("does not depend on how far in the map is now", () => {
    const size = { width: 390, height: 480 };
    expect(minMapZoom(at(leeds.lat, size, 17))).toBe(minMapZoom(at(leeds.lat, size, 9)));
  });

  it("zooms in to 18, and the usual zoom is between the two ends", () => {
    expect(maxMapZoom).toBe(18);
    const usual = zoomFor(mapPxPerKm, leeds.lat);
    expect(minMapZoom(viewAround(leeds))).toBeLessThan(usual);
    expect(usual).toBeLessThan(maxMapZoom);
  });
});

describe("what is in view at each zoom", () => {
  // Places at a known distance from the middle. 1 km is 1/111.2 of a degree of latitude.
  const away = (id: string, northKm: number, eastKm: number) => ({
    id,
    lat: leeds.lat + northKm / 111.2,
    lng: leeds.lng + eastKm / (111.2 * Math.cos((leeds.lat * Math.PI) / 180)),
  });
  const places = [
    away("50 m east", 0, 0.05),
    away("500 m north", 0.5, 0),
    away("1.1 km north", 1.1, 0),
    away("1.1 km east", 0, 1.1),
    away("10 km north", 10, 0),
    away("10 km east", 0, 10),
    away("30 km north", 30, 0),
  ];
  const seenAt = (center: { lat: number; lng: number }, zoom: number) =>
    viewFromCamera(cameraForView(center, zoom, frame), frame);
  const idsAt = (zoom: number) => inView(places, seenAt(leeds, zoom)).map((p) => p.id);

  it("counts places many km away when zoomed out", () => {
    expect(idsAt(10)).toEqual(["50 m east", "500 m north", "1.1 km north", "1.1 km east", "10 km north"]);
  });

  it("counts places about 1 km away at the usual zoom", () => {
    expect(idsAt(13.2)).toEqual(["50 m east", "500 m north", "1.1 km north"]);
  });

  it("counts only the nearest street when zoomed in", () => {
    expect(idsAt(17)).toEqual(["50 m east"]);
  });

  it("leaves out a place that is on the map but under the bottom card", () => {
    // 300 points below the middle of the uncovered part, which ends 240 points below it.
    const hidden = away("hidden", -300 / pxPerKmAt(13.2, leeds.lat), 0);
    expect(inView([hidden], seenAt(leeds, 13.2))).toEqual([]);
  });

  it("names the area in the middle at every zoom", () => {
    const listings = sampleListings();
    const kirkstall = listings.find((l) => l.area === "Kirkstall");
    if (!kirkstall) throw new Error("no sample listing in Kirkstall");
    const nowhere = { lat: leeds.lat + 1, lng: leeds.lng };
    for (const zoom of [10, 13.2, 17]) {
      expect(areaName(seenAt(leeds, zoom), leeds, listings)).toBe("Leeds city centre");
      expect(areaName(seenAt(kirkstall, zoom), leeds, listings)).toBe("Kirkstall");
      expect(areaName(seenAt(nowhere, zoom), leeds, listings)).toBe("Leeds");
    }
  });
});
