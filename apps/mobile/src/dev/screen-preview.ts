import type { Listing } from "@app/shared";
import { useSyncExternalStore } from "react";
import { devEnabled } from "./dev-enabled";

// Jump-to-state: the developer screen picks a state here and a screen shows it instead of its real data.
// This file holds no fake data itself (that stays in @app/shared/dev, used only by the developer screen),
// and a preview only shows when devEnabled() is true, so production builds always show real data.

export type ScreenPreview =
  // Only the Map tab uses these three. noMap: it says that the map can’t load. openSpot: the ids of the listings at one
  // spot whose list is open. selected: the id of the listing whose pin is chosen.
  | { name: string; kind: "listings"; listings: Listing[]; noMap?: true; openSpot?: string[]; selected?: string }
  | { name: "loading"; kind: "loading" }
  | { name: "error"; kind: "error" };

let current: ScreenPreview | null = null;
const listeners = new Set<() => void>();

export function setScreenPreview(preview: ScreenPreview | null): void {
  current = preview;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const read = () => current;

// The chosen preview, or null for real data (always null when the developer screens are off).
export function useScreenPreview(): ScreenPreview | null {
  const preview = useSyncExternalStore(subscribe, read, read);
  return devEnabled() ? preview : null;
}
