import { canOpen, origin, recordOpened, toggleSaved } from "@app/shared";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Linking } from "react-native";
import { useAccount } from "../../store/account";
import { useListings } from "../../store/listings";
import { usePhoneState } from "../../store/phone-state";
import { type DetailsView, detailsView, lockedText } from "./details.logic";

export type DetailsStatus = "full" | "locked" | "empty" | "loading" | "error";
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

export function useDetails(id: string, devState: DetailsDevState | null = null): Details {
  const router = useRouter();
  const { state, ready, update } = usePhoneState();
  const signedIn = useAccount().status === "signed-in";
  const { town, now, byId, status: listingsStatus, refresh } = useListings();
  const listing = useMemo(() => byId(id), [byId, id]);
  // "Try again" clears a forced state; a new forced state from the developer screen shows again.
  const [dismissed, setDismissed] = useState<DetailsDevState | null>(null);
  const forced = devState !== null && devState !== dismissed ? devState : null;
  // What was opened today is only known once the phone's choices are read, so nothing is opened or counted before then.
  // A listing not seen yet may still be on its way from the server.
  const status: DetailsStatus =
    forced ??
    (!ready
      ? "loading"
      : listing
        ? canOpen(state, listing.id, signedIn, now)
          ? "full"
          : "locked"
        : listingsStatus === "loading"
          ? "loading"
          : listingsStatus === "error"
            ? "error"
            : "empty");
  const shown = status === "full" || status === "locked" ? listing : null;
  const openedId = status === "full" ? listing?.id : undefined;

  // Location is not read yet, so distances are measured from the chosen town's centre, as on Explore.
  // Central London (origin with no location) is only a fallback for a town that is not known.
  const from = useMemo(() => (town ? { lat: town.lat, lng: town.lng } : origin(null)), [town]);
  const view = useMemo(() => (shown ? detailsView(shown, now, from) : null), [shown, now, from]);

  useEffect(() => {
    if (openedId) update((s) => recordOpened(s, openedId, now));
  }, [openedId, now, update]);

  const toggleSave = useCallback(() => {
    if (listing) update((s) => toggleSaved(s, listing.id));
  }, [listing, update]);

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
    },
    // Goes back to the tabs already open, if there are any, instead of stacking a second set.
    joinFree: () => router.dismissTo({ pathname: "/profile", params: { link: "join" } }),
    findSimilar: () => router.replace("/"),
    backToSaved: () => router.replace("/saved"),
  };
}
