import { type AccountState, accountStateFromPhone, KeptSync, phoneFromAccount } from "@app/shared";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { accountState, sendAccountState } from "../auth/auth";
import { useAccount } from "./account";
import {
  choicesKey,
  joinAccount,
  keptSyncKey,
  needsSending,
  neverSynced,
  noteChoices,
  syncKey,
} from "./account-sync.logic";
import { useListings } from "./listings";
import { usePhoneState } from "./phone-state";

// How long after a change it is sent, so several quick taps go together.
export const sendAfterMs = 2000;

async function readKept(): Promise<KeptSync> {
  try {
    const raw = await AsyncStorage.getItem(keptSyncKey);
    const kept = raw ? KeptSync.safeParse(JSON.parse(raw)) : null;
    return kept?.success ? kept.data : neverSynced();
  } catch (error: unknown) {
    console.warn("Could not read what was last synced.", error);
    return neverSynced();
  }
}

function keep(kept: KeptSync) {
  AsyncStorage.setItem(keptSyncKey, JSON.stringify(kept)).catch((error: unknown) => {
    console.warn("Could not keep what was last synced.", error);
  });
}

// Keeps a signed-in person's saved things and choices the same on all their phones. It shows nothing.
// Every sync does the same: get the account's copy, join it with the phone's, put the result on the phone, and send
// it back if the account lacks something. It runs on sign-in, at start, when the app comes to the front, and a short
// while after a change. A sync that fails is left for the next of those.
export function AccountSync() {
  const { state, ready, update } = usePhoneState();
  const { saved, savedReady, keepCopies } = useListings();
  const { email } = useAccount();
  const kept = useRef<KeptSync>(neverSynced());
  const [keptReady, setKeptReady] = useState(false);
  const loaded = ready && savedReady && keptReady;
  const who = loaded ? email : null;
  const key = syncKey(state);

  // What a running sync reads after waiting for the network. who is null once this is gone or signed out.
  const latest = useRef({ state, saved, who, key });
  useEffect(() => {
    latest.current = { state, saved, who, key };
  }, [state, saved, who, key]);

  useEffect(
    () => () => {
      latest.current = { ...latest.current, who: null };
    },
    [],
  );

  // Read after the choices, which every screen waits for.
  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    void readKept().then((read) => {
      if (cancelled) return;
      kept.current = read;
      setKeptReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [ready]);

  // Signed out too, so choices made before signing in have their time.
  useEffect(() => {
    if (!loaded) return;
    const noted = noteChoices(kept.current, state, new Date());
    if (noted === kept.current) return;
    kept.current = noted;
    keep(noted);
  }, [loaded, state]);

  // The key of what the last sync took in; anything else on the phone is a change still to send.
  const synced = useRef<string | null>(null);

  const syncOnce = useCallback(async () => {
    const person = latest.current.who;
    if (!person) return;
    const account = await accountState();
    // Someone may have signed out, or in as someone else, while the answer was on its way.
    if (latest.current.who !== person) return;

    const before = kept.current.email === person ? kept.current.accountSavedIds : [];
    const phone = accountStateFromPhone(latest.current.state, latest.current.saved, kept.current.changedAt);
    const joined: AccountState = account ? joinAccount(phone, account, before) : phone;
    synced.current = syncKey(joined);
    kept.current = {
      choices: choicesKey(joined),
      changedAt: joined.updatedAt,
      email: person,
      accountSavedIds: account?.savedIds ?? [],
    };
    keepCopies(joined.saved);
    if (syncKey(joined) !== syncKey(phone)) update((s) => phoneFromAccount(s, joined));

    try {
      if (!account || needsSending(joined, account)) {
        await sendAccountState(joined);
        if (kept.current.email === person) kept.current = { ...kept.current, accountSavedIds: joined.savedIds };
      }
    } finally {
      // Written last, after the phone's own state: the other way round, an app closed in between would take a saved
      // thing that had just arrived for one removed here.
      keep(kept.current);
    }
  }, [keepCopies, update]);

  // One sync at a time; one asked for meanwhile runs right after.
  const running = useRef(false);
  const again = useRef(false);
  const sync = useCallback(async () => {
    again.current = true;
    if (running.current) return;
    running.current = true;
    while (again.current) {
      again.current = false;
      try {
        await syncOnce();
      } catch (error: unknown) {
        // Expected when the network is slow or gone, so a warning, not an error report.
        console.warn("Could not sync with the account.", error);
      }
    }
    running.current = false;
  }, [syncOnce]);

  // On sign-in and at start, and each time the app comes to the front. On the way out, a change still waiting goes now.
  useEffect(() => {
    if (!who) return;
    synced.current = latest.current.key;
    void sync();
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active" || (s === "background" && latest.current.key !== synced.current)) void sync();
    });
    return () => sub.remove();
  }, [who, sync]);

  useEffect(() => {
    if (!who || key === synced.current) return;
    const timer = setTimeout(() => void sync(), sendAfterMs);
    return () => clearTimeout(timer);
  }, [who, key, sync]);

  return null;
}
