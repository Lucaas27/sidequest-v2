import { type LatLng, type LocationStatus, locationNote } from "@app/shared";
import * as Location from "expo-location";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { usePhoneState } from "./phone-state";

export type MyLocation = {
  // Where the phone is, or null when location is off or could not be found (screens then use London).
  point: LatLng | null;
  status: LocationStatus;
  // The line to show under 'Use my location'.
  note: string;
  // Turns 'Use my location' on or off. Turning it on is the only thing that asks the phone for permission.
  setUseLocation: (on: boolean) => void;
};

const LocationContext = createContext<MyLocation | null>(null);

// Finds the phone once for every screen, and only while 'Use my location' is on.
export function LocationProvider({ children }: { children: ReactNode }) {
  const { state, ready, update } = usePhoneState();
  const [found, setFound] = useState<{ point: LatLng | null; status: LocationStatus }>({
    point: null,
    status: "off",
  });
  const wanted = ready && state.useLocation;

  useEffect(() => {
    if (!wanted) {
      // A refusal or failure stays on show until the switch is tapped again.
      setFound((f) =>
        f.status === "denied" || f.status === "failed"
          ? { point: null, status: f.status }
          : { point: null, status: "off" },
      );
      return;
    }
    let cancelled = false;
    setFound({ point: null, status: "finding" });
    (async () => {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (cancelled) return;
      if (!permission.granted) {
        setFound({ point: null, status: "denied" });
        update((s) => ({ ...s, useLocation: false }));
        return;
      }
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      if (cancelled) return;
      setFound({ point: { lat: position.coords.latitude, lng: position.coords.longitude }, status: "on" });
    })().catch((error: unknown) => {
      console.warn("Could not find the phone's location; using London.", error);
      if (!cancelled) setFound({ point: null, status: "failed" });
    });
    return () => {
      cancelled = true;
    };
  }, [wanted, update]);

  const setUseLocation = useCallback(
    (on: boolean) => {
      setFound({ point: null, status: "off" });
      update((s) => ({ ...s, useLocation: on }));
    },
    [update],
  );

  const value = useMemo(
    () => ({ ...found, note: locationNote(found.status), setUseLocation }),
    [found, setUseLocation],
  );
  return <LocationContext.Provider value={value}>{children}</LocationContext.Provider>;
}

export function useMyLocation(): MyLocation {
  const value = useContext(LocationContext);
  if (!value) throw new Error("useMyLocation must be used inside LocationProvider");
  return value;
}
