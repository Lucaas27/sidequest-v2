import { type Theme, themeFor } from "@app/ui";
import {
  createExpression,
  featureFilter,
  type LayerSpecification,
  validateStyleMin,
} from "@maplibre/maplibre-gl-style-spec";
import { mapStyle, streetLayerIds } from "./map-style.logic";

const schemes = ["light", "dark"] as const;

// A theme where every colour is its own name, so a test can see which one a layer uses.
const names = Object.fromEntries(Object.keys(themeFor("light")).map((name) => [name, name])) as Theme;

function layer(id: string): LayerSpecification {
  const found = mapStyle(names).layers.find((l) => l.id === id);
  if (!found) throw new Error(`no layer ${id}`);
  return found;
}

function colours(l: LayerSpecification): [string, unknown][] {
  return Object.entries(l.paint ?? {}).filter(([key]) => key.endsWith("-color"));
}

// The width a line has at a zoom, worked out by the same code the map uses.
function widthAt(id: string, zoom: number): number {
  const width = (layer(id).paint as Record<string, unknown>)["line-width"];
  const made = createExpression(width, `layers.${id}.paint.line-width`);
  if (made.result === "error") throw new Error(`bad width on ${id}`);
  return made.value.evaluate({ zoom });
}

function addresses(value: unknown): string[] {
  if (typeof value === "string") return /^[a-z]+:\/\//i.test(value) ? [value] : [];
  return value && typeof value === "object" ? Object.values(value).flatMap(addresses) : [];
}

test.each(schemes)("the %s street design is a valid map style", (scheme) => {
  expect(validateStyleMin(mapStyle(themeFor(scheme)))).toEqual([]);
});

test.each(schemes)("every colour in the %s design comes from the theme", (scheme) => {
  const theme = themeFor(scheme);
  const allowed: unknown[] = Object.values(theme);
  for (const l of mapStyle(theme).layers) {
    expect(colours(l).length).toBeGreaterThan(0);
    for (const [, colour] of colours(l)) expect(allowed).toContain(colour);
  }
});

test("the layers are drawn in the approved order and colours", () => {
  const drawn = mapStyle(names).layers.map((l) => [l.id, ...colours(l).map(([, colour]) => colour)]);
  expect(drawn).toEqual([
    ["background", "mapLand"],
    ["park", "mapPark"],
    ["landcover", "mapPark"],
    ["water", "mapWater"],
    ["waterway", "mapWater"],
    ["service-road", "mapRoad"],
    ["street", "mapRoad"],
    ["middle-road", "mapRoad"],
    ["main-road-edge", "mapRoad"],
    ["main-road", "mapMajorRoad"],
    ["rail", "line"],
    ["street-name", "textSecondary", "mapLand"],
    ["place-name", "textSecondary", "mapLand"],
  ]);
});

test("there are no shops, bus stops or other icons", () => {
  const style = mapStyle(names);
  expect(style).not.toHaveProperty("sprite");
  expect(JSON.stringify(style)).not.toMatch(/icon-image|"poi"/);
});

test("the only addresses are OpenFreeMap's streets and letters", () => {
  const style = mapStyle(names);
  expect(Object.keys(style.sources)).toHaveLength(1);
  expect(addresses(style).sort()).toEqual([
    "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
    "https://tiles.openfreemap.org/planet",
  ]);
});

test.each([
  ["street", 2.5],
  ["middle-road", 5],
  ["main-road", 6],
  ["main-road-edge", 9],
  ["rail", 1.5],
])("%s is as wide as in the mockup at zoom 13, and grows with zoom", (id, width) => {
  expect(widthAt(id, 13)).toBeCloseTo(width);
  expect(widthAt(id, 10)).toBeLessThan(width);
  expect(widthAt(id, 16)).toBeGreaterThan(width);
});

test("small streets and street names wait until the map is close enough", () => {
  expect(layer("street").minzoom).toBeGreaterThanOrEqual(11);
  expect(layer("service-road").minzoom).toBeGreaterThan(layer("street").minzoom ?? 0);
  expect(layer("street-name").minzoom).toBeGreaterThanOrEqual(14);
  expect(layer("main-road").minzoom).toBeUndefined();
});

test.each(["place-name", "street-name"])("%s uses the English name first, in the approved letters", (id) => {
  const layout = layer(id).layout as Record<string, unknown>;
  expect(layout["text-font"]).toEqual(["Noto Sans Regular"]);
  expect(layout["text-size"]).toBe(12);
  const made = createExpression(layout["text-field"], "text-field");
  if (made.result === "error") throw new Error("bad name");
  const nameOf = (properties: Record<string, string>) =>
    String(made.value.evaluate({ zoom: 15 }, { type: "Point", properties }));
  expect(nameOf({ name: "Caerdydd", "name:en": "Cardiff" })).toBe("Cardiff");
  expect(nameOf({ name: "Leeds" })).toBe("Leeds");
});

// Whether a layer takes a street with this class, worked out by the same code the map uses.
function takes(id: string, properties: Record<string, string>): boolean {
  const { filter } = layer(id) as { filter?: Parameters<typeof featureFilter>[0] };
  // 2 is a line in the map's data.
  return featureFilter(filter, `layers.${id}.filter`).filter({ zoom: 16 }, { type: 2, properties });
}

test("only streets that are drawn get a name", () => {
  const streetLayers = ["service-road", "street", "middle-road", "main-road"];
  const streets: Record<string, string>[] = [
    ...["motorway", "trunk", "primary", "secondary", "tertiary", "minor", "service"].map((c) => ({ class: c })),
    { class: "path", subclass: "pedestrian" },
  ];
  for (const street of streets) {
    expect(streetLayers.filter((id) => takes(id, street))).toHaveLength(1);
    expect(takes("street-name", street)).toBe(true);
  }
  const others: Record<string, string>[] = [
    { class: "path", subclass: "footway" },
    { class: "ferry" },
    { class: "rail" },
  ];
  for (const other of others) {
    expect(streetLayers.filter((id) => takes(id, other))).toEqual([]);
    expect(takes("street-name", other)).toBe(false);
  }
});

test("the layers that show arrived streets are all those drawn from map data, and not the plain background", () => {
  const style = mapStyle(names);
  const ids = streetLayerIds(style);
  expect(ids).toEqual(style.layers.map((l) => l.id).filter((id) => id !== "background"));
  // A layer added later is included by itself.
  const [park] = style.layers.filter((l) => l.id === "park");
  if (!park) throw new Error("no park");
  expect(streetLayerIds({ ...style, layers: [...style.layers, { ...park, id: "new" }] })).toEqual([...ids, "new"]);
});
