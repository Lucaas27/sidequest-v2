import { origin, remindersOffText, savedGroups } from "@app/shared";
import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { useListings } from "../../store/listings";
import { withSaved } from "../../store/listings.logic";
import { usePhoneState } from "../../store/phone-state";
import { useReminders } from "../../store/reminders";
import { type SavedView, savedView } from "./saved.logic";

export type SavedStatus = "full" | "empty" | "loading" | "error";
// States the developer screen can force (?state=...), to check each against design/saved*.html.
// 'full' shows the five saved listings of design/saved.html whatever is kept on the phone.
export type SavedDevState = SavedStatus;
export const mockupSavedIds = [
  "lds-ghosts-lantern-walk",
  "lds-cellar-room-jazz",
  "lds-millennium-ice-rink",
  "lds-relaxed-panto",
  "lds-yorkshire-dales-day-trip",
];

export type Saved = {
  status: SavedStatus;
  view: SavedView;
  // The note under the heading when the phone refuses notifications, else null.
  remindersOff: string | null;
  openSettings: () => void;
  openListing: (id: string) => void;
  openExplore: () => void;
  openProfile: () => void;
  retry: () => void;
};

// remindersOffForced: the developer screen shows the refused-notifications note (?reminders=off).
export function useSaved(devState: SavedDevState | null = null, remindersOffForced = false): Saved {
  const router = useRouter();
  const reminders = useReminders();
  const { state, ready } = usePhoneState();
  const { listings, town, now, status: listingsStatus, refresh, saved } = useListings();
  // 'Try again' clears a forced state; a new forced state from the developer screen shows again.
  const [dismissed, setDismissed] = useState<SavedDevState | null>(null);
  const forced = devState !== null && devState !== dismissed ? devState : null;

  const savedIds = forced === "full" ? mockupSavedIds : forced === "empty" ? [] : state.savedIds;
  const hours = state.reminderHours;
  // Distances are measured from the chosen town's centre, as on Explore and Details.
  const from = useMemo(() => (town ? { lat: town.lat, lng: town.lng } : origin(null)), [town]);
  // Saved listings from another town, or gone from the latest reply, come from the copies kept on the phone.
  const all = useMemo(() => withSaved(listings, saved), [listings, saved]);
  const groups = useMemo(() => savedGroups(all, savedIds, now, hours), [all, savedIds, now, hours]);
  const view = useMemo(() => savedView(groups, hours, now, from), [groups, hours, now, from]);

  const status: SavedStatus =
    forced === "loading" || forced === "error"
      ? forced
      : forced === null && (!ready || (listingsStatus === "loading" && groups.count === 0))
        ? "loading"
        : forced === null && listingsStatus === "error" && groups.count === 0
          ? "error"
          : groups.count === 0
            ? "empty"
            : "full";

  return {
    status,
    view,
    remindersOff: remindersOffForced || reminders.permission === "off" ? remindersOffText : null,
    openSettings: reminders.openSettings,
    openListing: (id) => router.push({ pathname: "/listing/[id]", params: { id } }),
    openExplore: () => router.navigate("/"),
    openProfile: () => router.navigate("/profile"),
    retry: () => {
      setDismissed(forced);
      refresh();
    },
  };
}
