import {
  dailyFreePicks,
  distanceKm,
  distanceText,
  inUk,
  type LatLng,
  type Listing,
  ListingSource,
  type ListingsReply,
  labelText,
  priceText,
  type Weekday,
  walkMinutes,
} from "@app/shared";
import type { Badge } from "@app/ui/native";

// What the Details page shows, worked out from one listing. Wording follows design/details.html.

export type DetailsView = {
  labels: Badge[];
  photo: string;
  title: string;
  fromLine: string;
  dayLine: string;
  timeLine: string | null;
  priceLine: string;
  ages: string | null;
  place: string;
  distance: string;
  walk: string | null;
  weather: { temp: string; summary: string } | null;
  description: string;
  feeNote: string;
  bookLabel: string;
  bookUrl: string;
  barPrice: string;
  barNote: string | null;
};

export type DetailsStatus = "full" | "locked" | "empty" | "loading" | "error";

// The ask about the town named in a link: on its way, failed, or how each source answered. null when there is no such
// ask to make, because the link names no known town or the app runs on sample data.
export type TownAsk = "asking" | "failed" | ListingsReply["sources"] | null;

// Which page to show. A listing on hand always wins, whichever list it came from. A missing one is judged by the ask
// about the link's town when there is one, and by the phone's own list when there is not.
export function detailsStatus({
  id,
  ready,
  found,
  allowed,
  list,
  townAsk,
}: {
  id: string;
  // False until the phone's choices are read: what was opened today is not known before then.
  ready: boolean;
  found: boolean;
  // Whether the daily limit lets this listing open.
  allowed: boolean;
  list: "loading" | "ready" | "error";
  townAsk: TownAsk;
}): DetailsStatus {
  if (!ready) return "loading";
  if (found) return allowed ? "full" : "locked";
  if (townAsk === null) return list === "ready" ? "empty" : list;
  if (townAsk === "asking") return "loading";
  if (townAsk === "failed") return "error";
  // The server starts each id with its source, as in 'skiddle-123'.
  const source = ListingSource.options.find((s) => id.startsWith(`${s}-`));
  return source && townAsk[source] === "failed" ? "error" : "empty";
}

const sourceNames: Record<ListingSource, string> = { skiddle: "Skiddle", viator: "Viator" };
const shortDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const months = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const weekdayNames: Record<Weekday, string> = {
  mon: "Monday",
  tue: "Tuesday",
  wed: "Wednesday",
  thu: "Thursday",
  fri: "Friday",
  sat: "Saturday",
  sun: "Sunday",
};

// Things starting at 17:00 or later today read 'Tonight', as the evening filter counts them.
const eveningStarts = "17:00";
// Walking time is only worth showing for a walk of an hour or less.
const longestWalkMinutes = 60;

export function findListing(listings: readonly Listing[], id: string): Listing | null {
  return listings.find((l) => l.id === id) ?? null;
}

function toDate(now: Date | string): Date {
  return typeof now === "string" ? new Date(now) : now;
}

function dateText(at: Date): string {
  const uk = inUk(at);
  return `${shortDays[uk.weekday]} ${uk.day} ${months[uk.month - 1]}`;
}

// 'Tonight, Fri 18 December', 'Tomorrow, Sat 19 December', 'Every Tuesday', 'On now, until Sun 20 December'.
export function dayLine(listing: Pick<Listing, "start" | "end" | "recurring">, now: Date | string): string {
  if (listing.recurring) return `Every ${weekdayNames[listing.recurring.day]}`;
  if (listing.start === null) return "Date not confirmed yet";
  const nowDate = toDate(now);
  const today = inUk(nowDate);
  const start = new Date(listing.start);
  const startUk = inUk(start);
  if (startUk.dayNumber < today.dayNumber && listing.end !== null && new Date(listing.end) > nowDate) {
    return `On now, until ${dateText(new Date(listing.end))}`;
  }
  const ahead = startUk.dayNumber - today.dayNumber;
  if (ahead === 0) return `${startUk.time >= eveningStarts ? "Tonight" : "Today"}, ${dateText(start)}`;
  if (ahead === 1) return `Tomorrow, ${dateText(start)}`;
  return dateText(start);
}

// 'about 90 minutes', 'about 2½ hours', 'about 3 days'.
export function durationText(minutes: number): string {
  if (minutes < 120) return `about ${minutes} minutes`;
  const hours = Math.round(minutes / 30) / 2;
  if (hours >= 48) return `about ${Math.round(hours / 24)} days`;
  const whole = Math.floor(hours);
  return `about ${whole}${hours > whole ? "½" : ""} hours`;
}

// '19:30 to 21:00 · about 90 minutes', or just '19:30' with no end. null when undated.
export function timeLine(listing: Pick<Listing, "start" | "end">): string | null {
  if (listing.start === null) return null;
  const start = new Date(listing.start);
  const from = inUk(start).time;
  if (listing.end === null) return from;
  const end = new Date(listing.end);
  const minutes = Math.round((end.getTime() - start.getTime()) / 60_000);
  return `${from} to ${inUk(end).time} · ${durationText(minutes)}`;
}

function labelsFor(listing: Listing): Badge[] {
  const labels: Badge[] = listing.labels.map((label) =>
    label === "free" ? { text: labelText(label), tone: "free" } : { text: labelText(label) },
  );
  if (listing.outdoor) labels.push({ text: "Outdoors" });
  return labels;
}

// What a details page says when today's free picks are used up.
export function lockedText(now: Date | string): { title: string; body: string } {
  return {
    title: `You’ve seen today’s ${dailyFreePicks(now)} free picks`,
    body: "A free account shows you everything. Picks reset at midnight.",
  };
}

// Where people go. A tour placed at one of its stops says where to find the real meeting point.
function placeLine(listing: Listing): string {
  const place = listing.meetingPoint ?? `${listing.venue}, ${listing.area}`;
  return listing.approxPlace ? `${place}. The meeting point is on the booking page.` : place;
}

export function detailsView(listing: Listing, now: Date | string, from: LatLng): DetailsView {
  const source = sourceNames[listing.source];
  const price = priceText(listing);
  // A price note such as 'Free entry' is already the price text; only add notes like 'per adult'.
  const note = listing.priceGBP > 0 ? listing.priceNote : null;
  const km = distanceKm(from, listing);
  const minutes = walkMinutes(km);
  return {
    labels: labelsFor(listing),
    photo: listing.photo,
    title: listing.title,
    fromLine: `From: ${source}`,
    dayLine: dayLine(listing, now),
    timeLine: timeLine(listing),
    priceLine: note ? `${price} ${note}` : price,
    ages: listing.ages,
    place: placeLine(listing),
    distance: distanceText(km, listing),
    // No walking time to a stop on the tour: that is not where people set off for.
    walk:
      !listing.approxPlace && minutes <= longestWalkMinutes
        ? `${minutes} minute${minutes === 1 ? "" : "s"} on foot`
        : null,
    weather:
      listing.outdoor && listing.forecast
        ? { temp: `${Math.round(listing.forecast.tempC)}°C`, summary: listing.forecast.summary }
        : null,
    description: listing.description,
    feeNote: `Booking opens ${source}’s site. Sidequest may earn a small fee if you book. Your price stays the same.`,
    bookLabel: `Book on ${source}`,
    bookUrl: listing.bookUrl,
    barPrice: price,
    barNote: note,
  };
}
