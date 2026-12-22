import type { Theme } from "@app/ui";
import type {
  ExpressionSpecification,
  FilterSpecification,
  StyleSpecification,
  SymbolLayerSpecification,
} from "@maplibre/maplibre-gl-style-spec";

// How the streets are drawn: OpenFreeMap's map data in the colours of design/tokens.json, with no shops or icons.

const source = "streets";
const road = { source, "source-layer": "transportation" } as const;
const rounded = { "line-cap": "round", "line-join": "round" } as const;

// A width that grows with zoom. The middle number is the one drawn in design/map.html, which is about zoom 13.
function width(far: number, atZoom13: number, near: number): ExpressionSpecification {
  return ["interpolate", ["exponential", 1.4], ["zoom"], 8, far, 13, atZoom13, 18, near];
}

function classIs(...classes: string[]): ExpressionSpecification {
  return ["match", ["get", "class"], classes, true, false];
}

// Squares and piers are shapes in the same data, so only lines are taken as streets.
function lines(which: ExpressionSpecification): FilterSpecification {
  return ["all", ["==", ["geometry-type"], "LineString"], which];
}

const mainRoads = classIs("motorway", "trunk", "primary", "secondary");
const middleRoads = classIs("tertiary");
// Shopping streets with no cars are paths in the data, but people look for them by name. Other paths are not drawn.
const streets: ExpressionSpecification = ["any", classIs("minor"), ["==", ["get", "subclass"], "pedestrian"]];
const serviceRoads = classIs("service");

/** The street map's design in the colours of the light or dark theme. */
export function mapStyle(theme: Theme): StyleSpecification {
  const nameLayout: SymbolLayerSpecification["layout"] = {
    "text-field": ["coalesce", ["get", "name:en"], ["get", "name"]],
    "text-font": ["Noto Sans Regular"],
    "text-size": 12,
  };
  const namePaint: SymbolLayerSpecification["paint"] = {
    "text-color": theme.textSecondary,
    "text-halo-color": theme.mapLand,
    "text-halo-width": 1.5,
  };

  return {
    version: 8,
    glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
    sources: { [source]: { type: "vector", url: "https://tiles.openfreemap.org/planet" } },
    layers: [
      { id: "background", type: "background", paint: { "background-color": theme.mapLand } },
      { id: "park", type: "fill", source, "source-layer": "park", paint: { "fill-color": theme.mapPark } },
      {
        id: "landcover",
        type: "fill",
        source,
        "source-layer": "landcover",
        filter: classIs("wood", "grass"),
        paint: { "fill-color": theme.mapPark },
      },
      { id: "water", type: "fill", source, "source-layer": "water", paint: { "fill-color": theme.mapWater } },
      {
        id: "waterway",
        type: "line",
        source,
        "source-layer": "waterway",
        // Rivers and streams that run underground are left out.
        filter: ["!=", ["get", "brunnel"], "tunnel"],
        layout: rounded,
        paint: { "line-color": theme.mapWater, "line-width": width(0.5, 1.5, 8) },
      },
      {
        id: "service-road",
        type: "line",
        ...road,
        minzoom: 14,
        filter: lines(serviceRoads),
        layout: rounded,
        paint: { "line-color": theme.mapRoad, "line-width": width(0.25, 1.25, 8) },
      },
      {
        id: "street",
        type: "line",
        ...road,
        minzoom: 12,
        filter: lines(streets),
        layout: rounded,
        paint: { "line-color": theme.mapRoad, "line-width": width(0.5, 2.5, 18) },
      },
      {
        id: "middle-road",
        type: "line",
        ...road,
        minzoom: 10,
        filter: lines(middleRoads),
        layout: rounded,
        paint: { "line-color": theme.mapRoad, "line-width": width(0.5, 5, 24) },
      },
      {
        id: "main-road-edge",
        type: "line",
        ...road,
        filter: lines(mainRoads),
        layout: rounded,
        paint: { "line-color": theme.mapRoad, "line-width": width(1.5, 9, 34) },
      },
      {
        id: "main-road",
        type: "line",
        ...road,
        filter: lines(mainRoads),
        layout: rounded,
        paint: { "line-color": theme.mapMajorRoad, "line-width": width(0.75, 6, 28) },
      },
      {
        id: "rail",
        type: "line",
        ...road,
        filter: lines(classIs("rail")),
        paint: { "line-color": theme.line, "line-width": width(0.5, 1.5, 3) },
      },
      {
        id: "street-name",
        type: "symbol",
        source,
        "source-layer": "transportation_name",
        minzoom: 14,
        filter: ["any", mainRoads, middleRoads, streets, serviceRoads],
        layout: { ...nameLayout, "symbol-placement": "line" },
        paint: namePaint,
      },
      {
        id: "place-name",
        type: "symbol",
        source,
        "source-layer": "place",
        // Bigger places have a lower rank and win when two names would touch.
        layout: { ...nameLayout, "text-max-width": 8, "symbol-sort-key": ["coalesce", ["get", "rank"], 99] },
        paint: namePaint,
      },
    ],
  };
}

/** The ids of all layers drawn from map data. Something drawn by one of them proves that streets have arrived. */
export function streetLayerIds(style: StyleSpecification): string[] {
  return style.layers.filter((layer) => "source" in layer).map((layer) => layer.id);
}
