import type { Listing } from "@app/shared";
import { useSyncExternalStore } from "react";
import { devEnabled } from "./dev-enabled";

// Jump-to-state: the developer screen picks a state here and a screen shows it instead of its real data.
// This file holds no fake data itself (that stays in @app/shared/dev, used only by the developer screen),
// and a preview only shows when devEnabled() is true, so production builds always show real data.

export type ScreenPreview =
  // noMap: the Map tab says that the map can’t load. The other screens ignore it.
  | { name: string; kind: "listings"; listings: Listing[]; noMap?: true }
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
