import { inUk } from "./format.logic.ts";
import { openedTodayCount, openedTodayIds } from "./phone-state.logic.ts";
import type { PhoneState } from "./phone-state.ts";

// Signed-out people can open 3 listing details a day, 6 on Saturday and Sunday. Days split at midnight UK time.
// The phone keeps the count; the server does not know who opens what.

export function dailyFreePicks(now: Date | string): number {
  const weekday = inUk(typeof now === "string" ? new Date(now) : now).weekday;
  return weekday === 0 || weekday === 6 ? 6 : 3;
}

// How many free picks are left today after opening `openedToday` details.
export function freePicksLeft(openedToday: number, now: Date | string): number {
  return Math.max(0, dailyFreePicks(now) - openedToday);
}

// Whether a listing's details open: always when signed in, when it was already opened today or is saved, or while free
// picks are left. Otherwise its page asks the person to join free.
export function canOpen(state: PhoneState, id: string, signedIn: boolean, now: Date | string): boolean {
  if (signedIn || state.savedIds.includes(id) || openedTodayIds(state, now).includes(id)) return true;
  return freePicksLeft(openedTodayCount(state, now), now) > 0;
}
