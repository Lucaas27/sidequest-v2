import { Filters } from "./filters.ts";
import { inUk } from "./format.logic.ts";
import type { LatLng, Town } from "./listing.ts";
import { defaultPhoneState, PhoneState } from "./phone-state.ts";
import { nearestTown } from "./place.logic.ts";

// Reads the stored text back. Anything missing, unreadable or the wrong shape gives a fresh start.
export function parsePhoneState(raw: string | null): PhoneState {
  if (!raw) return defaultPhoneState();
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return defaultPhoneState();
  }
  const result = PhoneState.safeParse(data);
  return result.success ? result.data : defaultPhoneState();
}

// Saves a listing, or unsaves it when it is already saved. New ones go to the end.
export function toggleSaved(state: PhoneState, id: string): PhoneState {
  const savedIds = state.savedIds.includes(id) ? state.savedIds.filter((s) => s !== id) : [...state.savedIds, id];
  return { ...state, savedIds };
}

export function setFilters(state: PhoneState, filters: Filters): PhoneState {
  return { ...state, filters: Filters.parse(filters) };
}

// The UK calendar day as 'YYYY-MM-DD'. Days split at midnight UK time.
export function ukDate(now: Date | string): string {
  const { dayNumber } = inUk(typeof now === "string" ? new Date(now) : now);
  return new Date(dayNumber * 86_400_000).toISOString().slice(0, 10);
}

// Notes that a listing's details were opened. Each listing counts once a day; a new UK day starts the list again.
export function recordOpened(state: PhoneState, id: string, now: Date | string): PhoneState {
  const ids = openedTodayIds(state, now);
  return { ...state, openedToday: { date: ukDate(now), ids: ids.includes(id) ? ids : [...ids, id] } };
}

// The listings whose details were opened today.
export function openedTodayIds(state: PhoneState, now: Date | string): string[] {
  return state.openedToday.date === ukDate(now) ? state.openedToday.ids : [];
}

// How many listing details were opened today, for freePicksLeft.
export function openedTodayCount(state: PhoneState, now: Date | string): number {
  return openedTodayIds(state, now).length;
}

// The reminder choices on Profile: this many hours before a saved listing starts.
export const reminderChoices = [1, 2, 4] as const;

// Keeps a reminder choice from Profile. Anything but 1, 2 or 4 leaves it as it was.
export function setReminderHours(state: PhoneState, hours: number): PhoneState {
  return (reminderChoices as readonly number[]).includes(hours) ? { ...state, reminderHours: hours } : state;
}

// 'Show family picks first' on Profile. Explore reads it from the filters; the kept preference follows it.
export function setFamilyFirst(state: PhoneState, on: boolean): PhoneState {
  return { ...state, familyFirst: on, filters: { ...state.filters, familyFirst: on } };
}

// The Weekly email switch on Profile.
export function setWeeklyEmail(state: PhoneState, on: boolean): PhoneState {
  return { ...state, weeklyEmail: on };
}

// A town picked on Explore or Profile. It stays picked, even when location is on.
export function pickTown(state: PhoneState, slug: string): PhoneState {
  return { ...state, townSlug: slug, townPicked: true };
}

// With real listings, the town to show: the picked one, else the one nearest the phone, else London.
export function shownTownSlug(state: PhoneState, phone: LatLng | null, towns: readonly Town[]): string {
  if (state.townPicked) return state.townSlug;
  return (phone && nearestTown(phone, towns)?.slug) || "london";
}
