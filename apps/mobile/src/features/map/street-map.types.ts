import type { LatLng, MapCamera } from "@app/shared";
import type { Theme } from "@app/ui";
import type { ReactElement } from "react";

/** Something that stands on the map by its bottom middle, such as a price pin. The node handles its own taps. */
export type StreetMapMarker = LatLng & { id: string; onTop: boolean; node: ReactElement };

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
