import {
  type BudgetChoice,
  type DayChip,
  distanceKm,
  distanceText,
  type Filters,
  inUk,
  type LatLng,
  type Listing,
  labelText,
  nearestTown,
  priceText,
  type Town,
  whenText,
} from "@app/shared";
import type { Badge } from "@app/ui/native";

// The words and card text on Explore, worked out from the chosen day, filters and listings.

const dayNames: Record<string, string> = {
  mon: "Monday",
  tue: "Tuesday",
  wed: "Wednesday",
  thu: "Thursday",
  fri: "Friday",
  sat: "Saturday",
  sun: "Sunday",
};
const longDays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const longMonths = [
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

// 'tonight', 'tomorrow', 'this weekend', 'Monday' or 'every week'.
function dayPhrase(day: DayChip): string {
  if (day === "today") return "tonight";
  if (day === "tomorrow") return "tomorrow";
  if (day === "weekend") return "this weekend";
  if (day === "everyWeek") return "every week";
  return dayNames[day] ?? day;
}

// The big heading: 'What’s on tonight', 'What’s on this weekend', 'What’s on Monday'.
export function exploreHeading(day: DayChip): string {
  return `What’s on ${dayPhrase(day)}`;
}

// The title over the list: 'Tonight near you', 'This weekend near you', 'Monday near you'.
export function resultsTitle(day: DayChip): string {
  const phrase = dayPhrase(day);
  return `${phrase.charAt(0).toUpperCase()}${phrase.slice(1)} near you`;
}

// 'Friday 18 December · 42 sidequests near you', with today's UK date.
export function todayLine(now: Date | string, count: number): string {
  const today = inUk(typeof now === "string" ? new Date(now) : now);
  const things = count === 1 ? "1 sidequest" : `${count} sidequests`;
  return `${longDays[today.weekday]} ${today.day} ${longMonths[today.month - 1]} · ${things} near you`;
}

// The button that closes the filter sheet: 'Show 6 sidequests'.
export function showCountText(count: number): string {
  return count === 1 ? "Show 1 sidequest" : `Show ${count} sidequests`;
}

// Where distances on Explore are measured from: the phone when it is in the chosen town (nearest to that town's
// centre), otherwise the town's centre, so 'Within 10 km' still makes sense after picking a town far away.
export function measureFrom(town: Town, phone: LatLng | null, towns: readonly Town[]): LatLng {
  if (phone && nearestTown(phone, towns)?.slug === town.slug) return { lat: phone.lat, lng: phone.lng };
  return { lat: town.lat, lng: town.lng };
}

export function freePicksText(left: number, daily: number): { lead: string; rest: string } {
  return {
    lead: left > 0 ? `${left} of ${daily} free picks left today.` : "No free picks left today.",
    rest: "A free account shows you everything.",
  };
}

const budgetPhrases: Record<BudgetChoice, string> = {
  any: "on",
  free: "free",
  under10: "under £10",
  under20: "under £20",
  under50: "under £50",
};

// What the empty list says, and whether to offer 'Show this weekend'.
export function emptyText(filters: Filters, town: string): { title: string; body: string; offerWeekend: boolean } {
  const offerWeekend = filters.day !== "weekend";
  const phrase = dayPhrase(filters.day);
  const when = /^[A-Z]/.test(phrase) ? `on ${phrase}` : phrase;
  const budget = budgetPhrases[filters.budget];
  const title = budget === "on" && when.startsWith("on ") ? `Nothing ${when}` : `Nothing ${budget} ${when}`;
  const quiet = filters.budget === "any" ? `${town} is quiet for that day.` : `${town} is quiet for that budget.`;
  const tryThis = filters.budget === "any" ? "Try fewer filters" : "Try a bigger budget";
  const or = offerWeekend ? "or look at what’s on this weekend." : "or pick another day.";
  return { title, body: `${quiet} ${tryThis}, ${or}`, offerWeekend };
}

export type ExploreCard = {
  id: string;
  photo: string | null;
  title: string;
  when: string;
  price: string;
  distance: string;
  labels: Badge[];
  saved: boolean;
};

// A listing as a card shows it.
export function cardFor(listing: Listing, from: LatLng, now: Date | string, savedIds: readonly string[]): ExploreCard {
  return {
    id: listing.id,
    photo: listing.photo,
    title: listing.title,
    when: whenText(listing, now) ?? "Date to be confirmed",
    price: priceText(listing),
    distance: distanceText(distanceKm(from, listing)),
    labels: listing.labels.map((label) => ({ text: labelText(label), tone: label === "free" ? "free" : "plain" })),
    saved: savedIds.includes(listing.id),
  };
}

export type UndatedRow = { id: string; title: string; detail: string };

// A row in Dates not confirmed: 'Kirkstall · 5.3 km · Free'.
export function undatedRow(listing: Listing, from: LatLng): UndatedRow {
  return {
    id: listing.id,
    title: listing.title,
    detail: [listing.area, distanceText(distanceKm(from, listing)), priceText(listing)].join(" · "),
  };
}
