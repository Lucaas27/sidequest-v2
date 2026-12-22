import { defaultPhoneState, PhoneState, parsePhoneState } from "@app/shared";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

// Where the phone keeps the person’s choices. They leave it only for a signed-in person’s account (account-sync.tsx).
export const PHONE_STATE_KEY = "sidequest.phoneState.v1";

type Updater = (state: PhoneState) => PhoneState;

export type PhoneStateValue = {
  state: PhoneState;
  // False until the stored choices have been read. Screens can show defaults until then.
  ready: boolean;
  // Change the choices with one of the updaters from @app/shared (toggleSaved, setFilters, recordOpened ...).
  update: (change: Updater) => void;
};

const PhoneStateContext = createContext<PhoneStateValue | null>(null);

export function PhoneStateProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PhoneState>(defaultPhoneState);
  const [ready, setReady] = useState(false);
  // Taps made before the stored choices are read, replayed on top of them so none is lost.
  const early = useRef<Updater[]>([]);
  const loaded = useRef(false);

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(PHONE_STATE_KEY)
      .catch((error: unknown) => {
        console.warn("Could not read the saved choices; starting fresh.", error);
        return null;
      })
      .then((raw) => {
        if (cancelled) return;
        const stored = early.current.reduce((s, change) => PhoneState.parse(change(s)), parsePhoneState(raw));
        early.current = [];
        loaded.current = true;
        setState(stored);
        setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    AsyncStorage.setItem(PHONE_STATE_KEY, JSON.stringify(state)).catch((error: unknown) => {
      console.warn("Could not keep the choices on the phone.", error);
    });
  }, [ready, state]);

  const update = useCallback((change: Updater) => {
    if (!loaded.current) early.current.push(change);
    setState((s) => PhoneState.parse(change(s)));
  }, []);

  const value = useMemo(() => ({ state, ready, update }), [state, ready, update]);
  return <PhoneStateContext.Provider value={value}>{children}</PhoneStateContext.Provider>;
}

export function usePhoneState(): PhoneStateValue {
  const value = useContext(PhoneStateContext);
  if (!value) throw new Error("usePhoneState must be used inside PhoneStateProvider");
  return value;
}
