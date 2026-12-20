import { inUk } from "./format.logic.ts";

// Signed-out people can open 3 listing details a day, 6 on Saturday and Sunday. Days split at midnight UK time.
// Only shown for now; the server enforces it once accounts exist.

export function dailyFreePicks(now: Date | string): number {
  const weekday = inUk(typeof now === "string" ? new Date(now) : now).weekday;
  return weekday === 0 || weekday === 6 ? 6 : 3;
}

// How many free picks are left today after opening `openedToday` details.
export function freePicksLeft(openedToday: number, now: Date | string): number {
  return Math.max(0, dailyFreePicks(now) - openedToday);
}
