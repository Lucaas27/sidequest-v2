import type { MapCamera } from "@app/shared";
import { Camera, type CameraRef, Map as MapLibreMap, type MapRef, Marker } from "@maplibre/maplibre-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { View } from "react-native";
import { mapStyle, streetLayerIds } from "./map-style.logic";
import type { StreetMapProps } from "./street-map.types";

// How often to look whether streets have arrived.
const askEveryMs = 1000;

const place = ({ center, zoom }: MapCamera) => ({ center: [center.lng, center.lat] as [number, number], zoom });

// The street map on phones. It fills the space it is given. street-map.web.tsx is the same for the web.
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
}: StreetMapProps) {
  const map = useRef<MapRef>(null);
  const camera = useRef<CameraRef>(null);
  const [start] = useState(target);
  const movedTo = useRef(target.id);
  const ready = useRef(false);
  const initialViewState = useMemo(() => place(start), [start]);
  const colours = useMemo(() => mapStyle(theme), [theme]);

  const latest = useRef({ colours, onStreets });
  latest.current = { colours, onStreets };

  // The phone's library does not say when map data arrives, and its "fully rendered" events also come without any. So
  // ask what is drawn until something is.
  useEffect(() => {
    let asking = false;
    let done = false;
    const stop = () => {
      done = true;
      clearInterval(timer);
    };
    const ask = async () => {
      if (asking || !map.current) return;
      asking = true;
      try {
        const found = await map.current.queryRenderedFeatures({ layers: streetLayerIds(latest.current.colours) });
        if (done || found.length === 0) return;
        stop();
        latest.current.onStreets();
      } catch {
        // The map is not ready to answer, which is the same as nothing yet.
      } finally {
        asking = false;
      }
    };
    const timer = setInterval(() => void ask(), askEveryMs);
    return stop;
  }, []);

  useEffect(() => {
    if (target.id === movedTo.current) return;
    movedTo.current = target.id;
    if (target.animate) camera.current?.easeTo(place(target));
    else camera.current?.jumpTo(place(target));
  }, [target]);

  // The phone drops a move that comes before its map is ready, so the latest one is made again then. This event also
  // comes after a change of theme, when the map must stay where it is.
  const onReady = () => {
    if (ready.current) return;
    ready.current = true;
    if (target.id !== start.id) camera.current?.jumpTo(place(target));
  };

  return (
    <View
      style={{ flex: 1 }}
      pointerEvents={covered ? "none" : "auto"}
      accessibilityElementsHidden={covered}
      importantForAccessibility={covered ? "no-hide-descendants" : "auto"}
    >
      <MapLibreMap
        ref={map}
        style={{ flex: 1, backgroundColor: theme.mapLand }}
        mapStyle={colours}
        accessibilityLabel={label}
        touchRotate={false}
        touchPitch={false}
        logo={false}
        compass={false}
        attribution={false}
        onDidFinishLoadingStyle={onReady}
        onRegionDidChange={({ nativeEvent: { center, zoom, userInteraction } }) =>
          onSettle({ center: { lat: center[1], lng: center[0] }, zoom }, userInteraction)
        }
      >
        <Camera ref={camera} initialViewState={initialViewState} minZoom={minZoom} maxZoom={maxZoom} />
        {markers.map(({ id, lat, lng, anchor, onTop, node }) => (
          // No press handler here: the node inside handles taps, so one tap never counts twice.
          <Marker key={id} id={id} lngLat={[lng, lat]} anchor={anchor} style={{ zIndex: onTop ? 1 : 0 }}>
            {node}
          </Marker>
        ))}
      </MapLibreMap>
    </View>
  );
}
