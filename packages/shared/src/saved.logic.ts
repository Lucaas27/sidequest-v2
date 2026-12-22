import { matchesDay } from "./days.logic.ts";
import { distanceText, inUk } from "./format.logic.ts";
import type { LatLng, Listing } from "./listing.ts";
import { distanceKm } from "./place.logic.ts";
import type { Reminder } from "./reminder.ts";

// The Saved tab: which saved listings go under which heading, and when each reminder comes. UK time throughout.

const hourMs = 3_600_000;
const shortDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const shortMonths = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
// A reminder that would come before 08:00 comes at 20:00 the evening before instead (design/saved.html:
// the Dales trip leaving Saturday 08:30 is reminded on Friday at 20:00).
const earliestReminder = "08:00";
const eveningBeforeHour = 20;

const toDate = (now: Date | string) => (typeof now === "string" ? new Date(now) : now);

export type SavedGroups = {
  // How many saved listings are shown (ended ones are left out).
  count: number;
  // The saved listing starting soonest, when it starts within the reminder window. It is not repeated below.
  startsSoon: Listing | null;
  tonight: Listing[];
  weekend: Listing[];
  later: Listing[];
};

function byStart(a: Listing, b: Listing): number {
  if (a.start === null || b.start === null) return a.start === null ? (b.start === null ? 0 : 1) : -1;
  return Date.parse(a.start) - Date.parse(b.start);
}

function ended(listing: Listing, now: Date): boolean {
  if (listing.start === null || listing.recurring) return false;
  const end = listing.end === null ? Date.parse(listing.start) : Date.parse(listing.end);
  return end <= now.getTime();
}

// Saved listings in start order: Starts soon (within `hours` of now), Tonight (on today), This weekend, then Later
// (anything after, and undated listings last).
export function savedGroups(
  listings: readonly Listing[],
  savedIds: readonly string[],
  now: Date | string,
  hours = 2,
): SavedGroups {
  const nowDate = toDate(now);
  const ids = new Set(savedIds);
  const saved = listings.filter((l) => ids.has(l.id) && !ended(l, nowDate)).sort(byStart);
  const startsSoon =
    saved.find((l) => {
      if (l.start === null) return false;
      const ahead = Date.parse(l.start) - nowDate.getTime();
      return ahead > 0 && ahead <= hours * hourMs;
    }) ?? null;
  const groups: SavedGroups = { count: saved.length, startsSoon, tonight: [], weekend: [], later: [] };
  for (const l of saved) {
    if (l === startsSoon) continue;
    if (matchesDay(l, "today", nowDate)) groups.tonight.push(l);
    else if (matchesDay(l, "weekend", nowDate)) groups.weekend.push(l);
    else groups.later.push(l);
  }
  return groups;
}

// The moment the reminder for a listing comes: `hours` before it starts, moved to 20:00 the evening before
// when that would be before 08:00. null for a listing with no date.
export function reminderAt(listing: Pick<Listing, "start">, hours: number): Date | null {
  if (listing.start === null) return null;
  const at = new Date(Date.parse(listing.start) - hours * hourMs);
  const uk = inUk(at);
  if (uk.time >= earliestReminder) return at;
  // Step back to the UK midnight that starts this day, then to 20:00 the evening before.
  const [h, m] = uk.time.split(":").map(Number) as [number, number];
  const midnight = at.getTime() - (h * 60 + m) * 60_000 - at.getUTCSeconds() * 1000 - at.getUTCMilliseconds();
  return new Date(midnight - (24 - eveningBeforeHour) * hourMs);
}

// 'Reminder at 19:00' for later today, 'Reminder Sat at 12:00' within the coming week, 'Reminder Mon 28 Dec at
// 17:00' further on. null when the listing has no date or its reminder time has already gone.
export function reminderText(listing: Pick<Listing, "start">, hours: number, now: Date | string): string | null {
  const at = reminderAt(listing, hours);
  const nowDate = toDate(now);
  if (at === null || at < nowDate) return null;
  const uk = inUk(at);
  const ahead = uk.dayNumber - inUk(nowDate).dayNumber;
  if (ahead === 0) return `Reminder at ${uk.time}`;
  const day = ahead < 7 ? shortDays[uk.weekday] : `${shortDays[uk.weekday]} ${uk.day} ${shortMonths[uk.month - 1]}`;
  return `Reminder ${day} at ${uk.time}`;
}

// 'Starts in 2 hours' (to the nearest hour), or 'Starts in 45 minutes' under an hour.
export function startsInText(listing: Pick<Listing, "start">, now: Date | string): string {
  const minutes = listing.start === null ? 0 : Math.ceil((Date.parse(listing.start) - toDate(now).getTime()) / 60_000);
  if (minutes < 60) return `Starts in ${minutes} minute${minutes === 1 ? "" : "s"}`;
  const hours = Math.round(minutes / 60);
  return `Starts in ${hours} hour${hours === 1 ? "" : "s"}`;
}

// 'Starts at 19:00' on the day of the reminder, 'Starts tomorrow at 08:30' for one moved to the evening before.
function startsText(start: Date, at: Date): string {
  const s = inUk(start);
  const ahead = s.dayNumber - inUk(at).dayNumber;
  const day =
    ahead === 0 ? "" : ahead === 1 ? " tomorrow" : ` ${shortDays[s.weekday]} ${s.day} ${shortMonths[s.month - 1]}`;
  return `Starts${day} at ${s.time}`;
}

// The reminders the phone should have for the saved listings, soonest first: one per listing with a start whose
// reminder time is still ahead. The body reads 'Starts at 19:00 · 0.8 km', with the distance only when `from` is given.
export function reminderPlan(
  saved: readonly Listing[],
  hours: number,
  now: Date | string,
  from: LatLng | null = null,
): Reminder[] {
  const nowDate = toDate(now);
  const plan: Reminder[] = [];
  for (const listing of saved) {
    const at = reminderAt(listing, hours);
    if (listing.start === null || at === null || at <= nowDate) continue;
    const starts = startsText(new Date(listing.start), at);
    const body = from ? `${starts} · ${distanceText(distanceKm(from, listing), listing)}` : starts;
    plan.push({ id: listing.id, at: at.toISOString(), title: listing.title, body });
  }
  return plan.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

// The note on Profile and Saved when the phone refuses notifications, so reminders cannot come.
export const remindersOffText = "Reminders are off. Notifications for Sidequest are turned off on this phone.";
