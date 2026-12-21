import { distanceKm, inUk, type Listing, matchesDay, sortListings, type Town } from "@app/shared";
import { type SiteCard, siteCard } from "../../site/site.logic";

// The rules for a town page, such as "What's on in Leeds this weekend".

// The town with this slug, written exactly as in the address, or null.
export function townFromSlug(slug: string, towns: readonly Town[]): Town | null {
  return towns.find((town) => town.slug === slug) ?? null;
}

// The same distance the app asks the server for, so a town page never shows another town's listings.
const townKm = 25;
const maxCards = 40;

// This weekend's listings near the town centre, soonest first, as website cards with distances from the centre.
export function townPageListings(listings: readonly Listing[], town: Town, now: Date | string): SiteCard[] {
  const from = { lat: town.lat, lng: town.lng };
  const onThisWeekend = listings.filter(
    (listing) => matchesDay(listing, "weekend", now) && distanceKm(from, listing) <= townKm,
  );
  return sortListings(onThisWeekend, from)
    .slice(0, maxCards)
    .map((listing) => siteCard(listing, from, now));
}

const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const monthNames = [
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

// A UK day number (see inUk) as its weekday, date and month.
function ukDay(dayNumber: number) {
  const date = new Date(dayNumber * 86_400_000);
  return { weekday: dayNames[date.getUTCDay()], day: date.getUTCDate(), month: monthNames[date.getUTCMonth()] };
}

// The days the app's "This weekend" covers, in words: "Saturday 19 and Sunday 20 December". On a Sunday only that
// day is left, and a weekend across two months names both.
export function weekendInWords(now: Date | string): string {
  const today = inUk(typeof now === "string" ? new Date(now) : now);
  if (today.weekday === 0) {
    const sunday = ukDay(today.dayNumber);
    return `${sunday.weekday} ${sunday.day} ${sunday.month}`;
  }
  const saturday = ukDay(today.dayNumber + 6 - today.weekday);
  const sunday = ukDay(today.dayNumber + 7 - today.weekday);
  const first = saturday.month === sunday.month ? `${saturday.day}` : `${saturday.day} ${saturday.month}`;
  return `${saturday.weekday} ${first} and ${sunday.weekday} ${sunday.day} ${sunday.month}`;
}

export type TownPageText = { title: string; dates: string; description: string };

export function townPageText(town: Town, now: Date | string): TownPageText {
  const dates = weekendInWords(now);
  return {
    title: `What's on in ${town.name} this weekend`,
    dates,
    description: `Gigs, tours, markets and days out in ${town.name} on ${dates}, soonest first. Get the app to see what is on every day.`,
  };
}
