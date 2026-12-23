import { canOpen, origin, recordOpened, toggleSaved } from "@app/shared";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Linking } from "react-native";
import { useScreenPreview } from "../../dev/screen-preview";
import { useAccount } from "../../store/account";
import { useListings } from "../../store/listings";
import { listingsKm } from "../../store/listings.logic";
import { usePhoneState } from "../../store/phone-state";
import {
  type DetailsStatus,
  type DetailsView,
  detailsStatus,
  detailsView,
  lockedText,
  type TownAsk,
} from "./details.logic";

// States the developer screen can force, to check each one against design/details-*.html.
export type DetailsDevState = Exclude<DetailsStatus, "full">;

export type Details = {
  status: DetailsStatus;
  // Set when the page is full or locked.
  view: DetailsView | null;
  // The words on the locked page, shown when today's free picks are used up.
  locked: { title: string; body: string };
  saved: boolean;
  toggleSave: () => void;
  book: () => void;
  back: () => void;
  retry: () => void;
  joinFree: () => void;
  findSimilar: () => void;
  backToSaved: () => void;
};

// Asks once for the listings around the town a link names, when the listing is not on hand. The listings that come back
// are remembered by id, and the chosen town is never touched. `again` asks once more.
function useTownAsk(id: string, townSlug: string | undefined, found: boolean): { townAsk: TownAsk; again: () => void } {
  const { ready } = usePhoneState();
  const { towns, askArea, savedReady } = useListings();
  const town = towns.find((t) => t.slug === townSlug);
  const [attempt, setAttempt] = useState(0);
  // An answer counts only for the listing, town and attempt it was asked for.
  const key = JSON.stringify([id, townSlug, attempt]);
  const [answer, setAnswer] = useState<{ key: string; townAsk: TownAsk } | null>(null);
  const lat = town?.lat;
  const lng = town?.lng;
  // The saved copies are read first, as the listing may be among them.
  const needed = ready && savedReady && !found;

  useEffect(() => {
    if (!needed || !askArea || lat === undefined || lng === undefined) return;
    let cancelled = false;
    askArea({ lat, lng }, listingsKm).then(
      ({ sources }) => {
        if (!cancelled) setAnswer({ key, townAsk: sources });
      },
      (error: unknown) => {
        // Expected when the network is slow or gone, so a warning, not an error report.
        console.warn("Could not get the listings around the link's town.", error);
        if (!cancelled) setAnswer({ key, townAsk: "failed" });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [needed, askArea, lat, lng, key]);

  const again = useCallback(() => setAttempt((n) => n + 1), []);
  if (!town || !askArea) return { townAsk: null, again };
  return { townAsk: answer?.key === key ? answer.townAsk : "asking", again };
}

export function useDetails(id: string, townSlug?: string, devState: DetailsDevState | null = null): Details {
  const router = useRouter();
  const { state, ready, update } = usePhoneState();
  const signedIn = useAccount().status === "signed-in";
  const { town, now, byId, status: listingsStatus, refresh } = useListings();
  const preview = useScreenPreview();
  const real = useMemo(() => byId(id), [byId, id]);
  // A fake listing from a developer preview opens too, but is never saved or counted as opened.
  const fake = (preview?.kind === "listings" && preview.listings.find((l) => l.id === id)) || null;
  const listing = real ?? fake;
  const { townAsk, again } = useTownAsk(id, townSlug, listing !== null);
  // "Try again" clears a forced state; a new forced state from the developer screen shows again.
  const [dismissed, setDismissed] = useState<DetailsDevState | null>(null);
  const forced = devState !== null && devState !== dismissed ? devState : null;
  // A listing not seen yet may still be on its way from the server.
  const status: DetailsStatus =
    forced ??
    detailsStatus({
      id,
      ready,
      found: listing !== null,
      allowed: real ? canOpen(state, real.id, signedIn, now) : fake !== null,
      list: listingsStatus,
      townAsk,
    });
  const shown = status === "full" || status === "locked" ? listing : null;
  const openedId = status === "full" ? real?.id : undefined;

  // Location is not read yet, so distances are measured from the chosen town's centre, as on Explore.
  // Central London (origin with no location) is only a fallback for a town that is not known.
  const from = useMemo(() => (town ? { lat: town.lat, lng: town.lng } : origin(null)), [town]);
  const view = useMemo(() => (shown ? detailsView(shown, now, from) : null), [shown, now, from]);

  useEffect(() => {
    if (openedId) update((s) => recordOpened(s, openedId, now));
  }, [openedId, now, update]);

  const toggleSave = useCallback(() => {
    if (real) update((s) => toggleSaved(s, real.id));
  }, [real, update]);

  const book = useCallback(() => {
    if (!listing) return;
    Linking.openURL(listing.bookUrl).catch((error: unknown) => {
      console.warn("Could not open the booking page.", error);
    });
  }, [listing]);

  const back = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }, [router]);

  return {
    status,
    view,
    locked: lockedText(now),
    saved: listing ? state.savedIds.includes(listing.id) : false,
    toggleSave,
    book,
    back,
    retry: () => {
      setDismissed(forced);
      refresh();
      again();
    },
    // Goes back to the tabs already open, if there are any, instead of stacking a second set.
    joinFree: () => router.dismissTo({ pathname: "/profile", params: { link: "join" } }),
    findSimilar: () => router.replace("/"),
    backToSaved: () => router.replace("/saved"),
  };
}
