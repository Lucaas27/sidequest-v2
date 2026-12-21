import { origin, recordOpened, sampleListings, sampleNow, sampleTowns, toggleSaved } from "@app/shared";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Linking } from "react-native";
import { usePhoneState } from "../../store/phone-state";
import { type DetailsView, detailsView, findListing } from "./details.logic";

// Goal 1 runs on sample data with a fixed "now"; real listings replace these two in this one place.
const listings = sampleListings();
const now = sampleNow;
const towns = sampleTowns();

export type DetailsStatus = "full" | "empty" | "loading" | "error";
// States the developer screen can force, to check each one against design/details-*.html.
export type DetailsDevState = Exclude<DetailsStatus, "full">;

export type Details = {
  status: DetailsStatus;
  view: DetailsView | null;
  saved: boolean;
  toggleSave: () => void;
  book: () => void;
  back: () => void;
  retry: () => void;
  findSimilar: () => void;
  backToSaved: () => void;
};

export function useDetails(id: string, devState: DetailsDevState | null = null): Details {
  const router = useRouter();
  const { state, update } = usePhoneState();
  const listing = useMemo(() => findListing(listings, id), [id]);
  // "Try again" clears a forced state; a new forced state from the developer screen shows again.
  const [dismissed, setDismissed] = useState<DetailsDevState | null>(null);
  const forced = devState !== null && devState !== dismissed ? devState : null;
  const status: DetailsStatus = forced ?? (listing ? "full" : "empty");
  const shown = status === "full" ? listing : null;

  // Location is not read yet, so distances are measured from the chosen town's centre, as on Explore.
  // Central London (origin with no location) is only a fallback for a town that is not known.
  const town = towns.find((t) => t.slug === state.townSlug);
  const from = useMemo(() => (town ? { lat: town.lat, lng: town.lng } : origin(null)), [town]);
  const view = useMemo(() => (shown ? detailsView(shown, now, from) : null), [shown, from]);

  useEffect(() => {
    if (shown) update((s) => recordOpened(s, shown.id, now));
  }, [shown, update]);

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
    saved: listing ? state.savedIds.includes(listing.id) : false,
    toggleSave,
    book,
    back,
    retry: () => setDismissed(forced),
    findSimilar: () => router.replace("/"),
    backToSaved: () => router.replace("/saved"),
  };
}
