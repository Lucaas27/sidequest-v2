import type { MapCamera } from "@app/shared";
import { Camera, type CameraRef, Map as MapLibreMap, type MapRef, Marker } from "@maplibre/maplibre-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { mapStyle, streetLayerIds } from "./map-style.logic";
import { levelZIndex, type StreetMapMarker, type StreetMapProps } from "./street-map.types";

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
        {markers.map((marker) => (
          // No press handler here: the node inside handles taps, so one tap never counts twice.
          <Marker
            key={marker.id}
            id={marker.id}
            lngLat={[marker.lng, marker.lat]}
            anchor={marker.anchor}
            offset={marker.level === "behind" ? behindOffset(marker.size) : undefined}
            style={{ zIndex: levelZIndex[marker.level] }}
          >
            {marker.level === "behind" ? <Behind>{marker.node}</Behind> : marker.node}
          </Marker>
        ))}
      </MapLibreMap>
    </View>
  );
}

// The library puts each marker in a box of its own that takes touches whatever the node says, and on phones the newest
// box gets them first, whatever its zIndex. A picture behind the pins would so block the pins on it. Its box is therefore
// one point, and the picture reaches out of it to the right and down: Android may cut off what reaches out to the left or
// up. The offset puts the middle of the picture on the place.
const behindBox = 1;
const behindOffset = (size: number): [number, number] => [(behindBox - size) / 2, (behindBox - size) / 2];

function Behind({ children }: { children: StreetMapMarker["node"] }) {
  return (
    <View
      style={styles.behind}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({ behind: { width: behindBox, height: behindBox } });
