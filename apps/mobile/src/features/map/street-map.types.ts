import type { LatLng, MapCamera } from "@app/shared";
import type { Theme } from "@app/ui";
import type { ReactElement } from "react";

/**
 * Something that stands on the map, such as a price pin. The anchor is the part of it that is on the place: its bottom
 * middle, its centre or its top middle. A marker keeps the anchor it was made with, so another anchor needs another id.
 * The node handles its own taps. One that is "behind" is a picture under all others, size wide and tall and centred on the
 * place. It takes no taps and is hidden from screen readers.
 */
export type StreetMapMarker = LatLng & { id: string; node: ReactElement } & (
    | { level: "usual" | "top"; anchor: "bottom" | "center" | "top" }
    | { level: "behind"; anchor: "center"; size: number }
  );

/** The zIndex of each level. A number below 0 would put a marker behind the web map's canvas. */
export const levelZIndex = { behind: 0, usual: 1, top: 2 } as const;

/** What the street map takes. The phone (street-map.tsx) and the web (street-map.web.tsx) versions share it. */
export type StreetMapProps = {
  theme: Theme;
  /** Where the map should be. It moves only when the id changes, so a person's own moves are left alone. */
  target: MapCamera & { id: number; animate: boolean };
  minZoom: number;
  maxZoom: number;
  /** What a screen reader calls the map. */
  label: string;
  markers: StreetMapMarker[];
  /** Something lies over the whole map. It keeps its size and place, but not for taps, screen readers or the keyboard. */
  covered: boolean;
  /** Called each time the map comes to rest. */
  onSettle: (camera: MapCamera, byPerson: boolean) => void;
  /** Map data has arrived. Called once per mounted map. */
  onStreets: () => void;
  /** This browser cannot draw the map. Never called on phones. */
  onCannotDraw: () => void;
};
