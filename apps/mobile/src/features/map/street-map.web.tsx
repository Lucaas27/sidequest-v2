import "maplibre-gl/dist/maplibre-gl.css";
import type { MapCamera } from "@app/shared";
import { space } from "@app/ui";
import { Map as MapLibreMap, type MapSourceDataEvent, Marker, setWorkerUrl } from "maplibre-gl";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { View } from "react-native";
import { mapStyle } from "./map-style.logic";
import { levelZIndex, type StreetMapMarker, type StreetMapProps } from "./street-map.types";

// The phone app is type checked without the browser's own types, so the few parts used here are named by hand.
type PageElement = HTMLElement & {
  style: { zIndex: string; pointerEvents: string };
  setAttribute: (name: string, value: string) => void;
  removeAttribute: (name: string) => void;
};
declare const document: { createElement: (tag: "div") => PageElement };

// The library loads its second file by address. The copy is in public/, and map-worker.test.ts keeps it up to date.
setWorkerUrl("/maplibre-gl-worker.mjs");

const place = ({ center, zoom }: MapCamera) => ({ center: [center.lng, center.lat] as [number, number], zoom });

// The street map in the web preview. It fills the space it is given. street-map.tsx is the same for phones.
export function StreetMap({
  theme,
  target,
  minZoom,
  maxZoom,
  label,
  markers,
  covered,
  onSettle,
  onStreets,
  onCannotDraw,
}: StreetMapProps) {
  const box = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapLibreMap | null>(null);
  const colours = useMemo(() => mapStyle(theme), [theme]);
  const shown = useRef({ id: target.id, colours });
  const latest = useRef({ target, colours, minZoom, maxZoom, onSettle, onStreets, onCannotDraw });
  latest.current = { target, colours, minZoom, maxZoom, onSettle, onStreets, onCannotDraw };

  useEffect(() => {
    if (!box.current) return;
    const first = latest.current;
    let made: MapLibreMap;
    try {
      made = new MapLibreMap({
        container: box.current,
        style: first.colours,
        ...place(first.target),
        minZoom: first.minZoom,
        maxZoom: first.maxZoom,
        dragRotate: false,
        touchPitch: false,
        maxPitch: 0,
        maplibreLogo: false,
        attributionControl: false,
      });
    } catch {
      // Without WebGL there are no streets; the plain background below stays.
      console.warn("This browser cannot draw the street map.");
      latest.current.onCannotDraw();
      return;
    }
    made.touchZoomRotate.disableRotation();
    made.keyboard.disableRotation();
    // Streets that cannot be loaded, such as when offline, are expected. Unheard, the library reports them as errors.
    made.on("error", () => console.warn("Part of the street map could not be loaded."));
    // A part of the map that is missing (404) also ends up "loaded", but without the list of what is in it.
    const onData = (event: MapSourceDataEvent) => {
      if (event.tile?.state !== "loaded" || !event.tile.latestFeatureIndex) return;
      made.off("sourcedata", onData);
      latest.current.onStreets();
    };
    made.on("sourcedata", onData);
    made.on("moveend", (event) => {
      const { lat, lng } = made.getCenter();
      const byPerson = "originalEvent" in event && Boolean(event.originalEvent);
      latest.current.onSettle({ center: { lat, lng }, zoom: made.getZoom() }, byPerson);
    });
    shown.current = { id: first.target.id, colours: first.colours };
    setMap(made);
    return () => {
      setMap(null);
      made.remove();
    };
  }, []);

  useEffect(() => {
    // The lowest zoom is lifted first, so the two limits never cross on the way.
    map?.setMinZoom(null).setMaxZoom(maxZoom).setMinZoom(minZoom);
  }, [map, minZoom, maxZoom]);

  useEffect(() => {
    if (!map || target.id === shown.current.id) return;
    shown.current.id = target.id;
    if (target.animate) map.easeTo(place(target));
    else map.jumpTo(place(target));
  }, [map, target]);

  useEffect(() => {
    if (!map || colours === shown.current.colours) return;
    shown.current.colours = colours;
    map.setStyle(colours);
  }, [map, colours]);

  useEffect(() => {
    (map?.getCanvas() as PageElement | undefined)?.setAttribute("aria-label", label);
  }, [map, label]);

  // The browser's own ring is one point wide at the very edge of the screen, where it can hardly be seen. This one is
  // drawn inside the edge, and only for people who use the keyboard.
  const focusRing = `.maplibregl-canvas:focus-visible { outline: ${space[1]}px solid ${theme.text}; outline-offset: -${space[1]}px; }`;

  return (
    <View style={{ flex: 1, backgroundColor: theme.mapLand }}>
      <style>{focusRing}</style>
      {/* Hidden this way the map keeps its size; with display none it would shrink to nothing. */}
      <div ref={box} style={{ position: "absolute", inset: 0, visibility: covered ? "hidden" : undefined }} />
      {map ? markers.map((marker) => <PlacedMarker key={marker.id} map={map} marker={marker} />) : null}
    </View>
  );
}

// The library moves the element with the map; React draws the node inside it.
function PlacedMarker({ map, marker }: { map: MapLibreMap; marker: StreetMapMarker }) {
  const { lat, lng, anchor, level, node } = marker;
  const [element] = useState(() => document.createElement("div"));
  const [placed] = useState(() => new Marker({ element, anchor }).setLngLat([lng, lat]));

  useEffect(() => {
    placed.addTo(map);
    return () => {
      placed.remove();
    };
  }, [map, placed]);

  useEffect(() => {
    placed.setLngLat([lng, lat]);
  }, [placed, lat, lng]);

  useEffect(() => {
    const behind = level === "behind";
    element.style.zIndex = String(levelZIndex[level]);
    // The library's element is around the node, so it is the one that must let taps and drags through.
    element.style.pointerEvents = behind ? "none" : "";
    if (behind) element.setAttribute("aria-hidden", "true");
    else element.removeAttribute("aria-hidden");
  }, [element, level]);

  return createPortal(node, element);
}
