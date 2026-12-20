import { Filters } from "./filters.ts";
import { inUk } from "./format.logic.ts";
import { defaultPhoneState, PhoneState } from "./phone-state.ts";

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
function ukDate(now: Date | string): string {
  const { dayNumber } = inUk(typeof now === "string" ? new Date(now) : now);
  return new Date(dayNumber * 86_400_000).toISOString().slice(0, 10);
}

// Notes that a listing's details were opened. Each listing counts once a day; a new UK day starts the list again.
export function recordOpened(state: PhoneState, id: string, now: Date | string): PhoneState {
  const date = ukDate(now);
  const ids = state.openedToday.date === date ? state.openedToday.ids : [];
  return { ...state, openedToday: { date, ids: ids.includes(id) ? ids : [...ids, id] } };
}

// How many listing details were opened today, for freePicksLeft.
export function openedTodayCount(state: PhoneState, now: Date | string): number {
  return state.openedToday.date === ukDate(now) ? state.openedToday.ids.length : 0;
}
