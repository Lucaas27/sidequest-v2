import type { Listing, ListingLabel, ListingSource, Recurring, Weekday } from "./listing.ts";

// How listings read on screen, written the way the approved mockups write them. All times are UK time.

const ukParts = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/London",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export type UkMoment = { dayNumber: number; weekday: number; day: number; month: number; time: string };

// The UK calendar day and clock time of a moment. dayNumber counts UK calendar days; weekday is 0 (Sunday) to 6.
export function inUk(date: Date): UkMoment {
  const parts: Record<string, string> = {};
  for (const p of ukParts.formatToParts(date)) parts[p.type] = p.value;
  const year = Number(parts.year);
  const month = Number(parts.month);
  const day = Number(parts.day);
  const utcMidnight = Date.UTC(year, month - 1, day);
  return {
    dayNumber: Math.round(utcMidnight / 86_400_000),
    weekday: new Date(utcMidnight).getUTCDay(),
    day,
    month,
    time: `${parts.hour}:${parts.minute}`,
  };
}

const shortDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const shortMonths = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const weekdayNames: Record<Weekday, string> = {
  mon: "Monday",
  tue: "Tuesday",
  wed: "Wednesday",
  thu: "Thursday",
  fri: "Friday",
  sat: "Saturday",
  sun: "Sunday",
};

// "Sat 19 Dec".
function dateText(when: UkMoment): string {
  return `${shortDays[when.weekday]} ${when.day} ${shortMonths[when.month - 1]}`;
}

// "Today", "Tomorrow" or "Sat 19 Dec", counted in UK calendar days from now.
function dayText(when: UkMoment, today: UkMoment): string {
  const ahead = when.dayNumber - today.dayNumber;
  if (ahead === 0) return "Today";
  if (ahead === 1) return "Tomorrow";
  return dateText(when);
}

const longOpeningHours = 6;

type Timed = Pick<Listing, "start" | "end" | "recurring">;

// The moment worth showing: when it starts, or when it ends ("until") for something long already running.
// null when the date is not confirmed.
function shownMoment(listing: Timed, nowDate: Date): { until: boolean; at: UkMoment } | null {
  if (listing.start === null) return null;
  const start = new Date(listing.start);
  if (listing.end !== null && start <= nowDate) {
    const end = new Date(listing.end);
    // Long openings (an ice rink open 10:00 to 22:00) and things that began on an earlier day read 'until';
    // a shorter event already on keeps its start time, as on the Explore mockup.
    const longOpening = end.getTime() - start.getTime() >= longOpeningHours * 3_600_000;
    if (end > nowDate && (longOpening || inUk(start).dayNumber < inUk(nowDate).dayNumber)) {
      return { until: true, at: inUk(end) };
    }
  }
  return { until: false, at: inUk(start) };
}

function weeklyText(recurring: Recurring): string {
  return `Every ${weekdayNames[recurring.day]}, ${recurring.time}`;
}

const toDate = (now: Date | string) => (typeof now === "string" ? new Date(now) : now);

// When a listing happens, relative to `now`: 'Today, 19:30', 'Today, until 22:00', 'Tomorrow, 14:00',
// 'Sat 19 Dec, 11:00' or 'Every Tuesday, 20:00'. null when the date is not confirmed.
export function whenText(listing: Timed, now: Date | string): string | null {
  if (listing.recurring) return weeklyText(listing.recurring);
  const shown = shownMoment(listing, toDate(now));
  if (shown === null) return null;
  const day = dayText(shown.at, inUk(toDate(now)));
  if (!shown.until) return `${day}, ${shown.at.time}`;
  return day === "Today"
    ? `Today, until ${shown.at.time}`
    : `Until ${day === "Tomorrow" ? "tomorrow" : day}, ${shown.at.time}`;
}

// The same with the day always written out, for anything read later than it is written, such as an email:
// 'Fri 18 Dec, 19:30', 'Until Sun 20 Dec, 17:00' or 'Every Friday, 20:00'.
export function datedWhenText(listing: Timed, now: Date | string): string | null {
  if (listing.recurring) return weeklyText(listing.recurring);
  const shown = shownMoment(listing, toDate(now));
  if (shown === null) return null;
  return `${shown.until ? "Until " : ""}${dateText(shown.at)}, ${shown.at.time}`;
}

function pounds(amount: number): string {
  return Number.isInteger(amount) ? `£${amount}` : `£${amount.toFixed(2)}`;
}

// 'Free', 'Free entry', '£14' or 'From £12'.
export function priceText(listing: Pick<Listing, "priceGBP" | "priceFrom" | "priceNote">): string {
  if (listing.priceGBP === 0) return listing.priceNote?.startsWith("Free") ? listing.priceNote : "Free";
  return listing.priceFrom ? `From ${pounds(listing.priceGBP)}` : pounds(listing.priceGBP);
}

// '1.2 km', or 'about 1.2 km' for a tour placed at one of its stops.
export function distanceText(km: number, listing: Pick<Listing, "approxPlace"> = {}): string {
  return `${listing.approxPlace ? "about " : ""}${km.toFixed(1)} km`;
}

const walkingKmPerHour = 5;

// Minutes on foot at 5 km an hour, rounded up, at least one.
export function walkMinutes(km: number): number {
  // The small allowance stops rounding noise in the sum (for example 13.000…02) from adding a minute.
  return Math.max(1, Math.ceil((km * 60) / walkingKmPerHour - 1e-9));
}

const labelNames: Record<ListingLabel, string> = {
  free: "Free",
  family: "Family",
  accessible: "Accessible / relaxed",
  adultsOnly: "Adults only",
};

// 'Free', 'Family', 'Accessible / relaxed' or 'Adults only'.
export function labelText(label: ListingLabel): string {
  return labelNames[label];
}

// Where people go. A tour placed at one of its stops says where to find the real meeting point.
export function placeText(listing: Pick<Listing, "venue" | "area" | "meetingPoint" | "approxPlace">): string {
  const place = listing.meetingPoint ?? `${listing.venue}, ${listing.area}`;
  return listing.approxPlace ? `${place}. The meeting point is on the booking page.` : place;
}

const sourceNames: Record<ListingSource, string> = { skiddle: "Skiddle", viator: "Viator" };

// 'Skiddle' or 'Viator', the provider people book with.
export function sourceName(source: ListingSource): string {
  return sourceNames[source];
}

// The note beside a booking link, about the fee the provider may pay us.
export function bookingFeeText(source: ListingSource): string {
  return `Booking opens ${sourceName(source)}’s site. Sidequest may earn a small fee if you book. Your price stays the same.`;
}
