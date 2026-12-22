import {
  distanceKm,
  inUk,
  type Listing,
  matchesDay,
  type SourceState,
  sortListings,
  type Town,
  toUkDateTime,
} from "@app/shared";
import { type SiteCard, type StoreLinks, siteCard } from "../../site/site.logic";

// The rules for a town page, such as "What's on in Leeds this weekend".

// The town with this slug, written exactly as in the address, or null.
export function townFromSlug(slug: string, towns: readonly Town[]): Town | null {
  return towns.find((town) => town.slug === slug) ?? null;
}

// The same distance the app asks the server for, so a town page never shows another town's listings.
const townKm = 25;
const maxCards = 40;

// This weekend's listings near the town centre, soonest first, at most 40: the ones the page shows.
export function weekendListings(listings: readonly Listing[], town: Town, now: Date | string): Listing[] {
  const from = { lat: town.lat, lng: town.lng };
  const onThisWeekend = listings.filter(
    (listing) => matchesDay(listing, "weekend", now) && distanceKm(from, listing) <= townKm,
  );
  return sortListings(onThisWeekend, from).slice(0, maxCards);
}

// This weekend's listings as website cards, with distances from the town centre.
export function townPageListings(listings: readonly Listing[], town: Town, now: Date | string): SiteCard[] {
  const from = { lat: town.lat, lng: town.lng };
  return weekendListings(listings, town, now).map((listing) => siteCard(listing, from, now));
}

// The page's listings as a schema.org list of events, so search engines can show their dates and places. Only
// listings with a confirmed start are events; the rest have no date to give.
export function eventsJsonLd(listings: readonly Listing[], town: Town, pageUrl: string) {
  const events = listings.flatMap((listing) =>
    listing.start === null
      ? []
      : [
          {
            "@type": "Event",
            name: listing.title,
            description: listing.description,
            startDate: listing.start,
            ...(listing.end ? { endDate: listing.end } : {}),
            eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
            location: {
              "@type": "Place",
              // A stop on a tour is not where it takes place, so such a tour is only placed in the town.
              name: listing.approxPlace ? town.name : listing.venue,
              address: { "@type": "PostalAddress", addressLocality: town.name, addressCountry: "GB" },
            },
            image: [listing.photo],
            offers: { "@type": "Offer", price: listing.priceGBP, priceCurrency: "GBP", url: listing.bookUrl },
          },
        ],
  );
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `What's on in ${town.name} this weekend`,
    url: pageUrl,
    numberOfItems: events.length,
    itemListElement: events.map((item, i) => ({ "@type": "ListItem", position: i + 1, item })),
  };
}

// JSON to put inside a <script> tag. Every "<" is written as \u003c, which JSON reads back the same, so no text in
// a listing can close the script tag or start a comment.
export function scriptJson(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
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

// The slug in a town page address, /whats-on/<slug> (a trailing slash is fine), or null for any other address.
export function slugFromPath(pathname: string): string | null {
  return /^\/whats-on\/([^/]+)\/?$/.exec(pathname)?.[1] ?? null;
}

// The town and listing id in a pick's address, /whats-on/<slug>/<encoded id> (see pickPageUrl), or null for any other
// address or an id that cannot be decoded.
export function pickFromPath(pathname: string): { townSlug: string; id: string } | null {
  const [, townSlug, encodedId] = /^\/whats-on\/([^/]+)\/([^/]+)\/?$/.exec(pathname) ?? [];
  if (!townSlug || !encodedId) return null;
  try {
    return { townSlug, id: decodeURIComponent(encodedId) };
  } catch {
    return null;
  }
}

// Where a built town page is kept: one copy per town per UK calendar day, so the first visit each day builds it
// fresh. Bump the version when the page markup changes, so old copies are not served.
// A page also has its store links in its key, so a new link shows as soon as it is found.
export function townPageCacheKey(slug: string, now: Date, links: StoreLinks): string {
  const listed = Object.entries(links).flatMap(([store, link]) => (link ? [[store, link]] : []));
  const key = `https://town-pages/v4/${slug}/${ukDate(now)}`;
  return listed.length > 0 ? `${key}?${new URLSearchParams(listed)}` : key;
}

// The UK date of `now`, as YYYY-MM-DD.
export function ukDate(now: Date): string {
  return toUkDateTime(now).slice(0, 10);
}

// Where one town's weekend count is kept beside its page, for the same UK day.
export function townCountCacheKey(slug: string, now: Date): string {
  return `https://town-pages/v1/count/${slug}/${ukDate(now)}`;
}

// Where the whole /town-counts.json answer is kept for the UK day.
export function townCountsCacheKey(now: Date): string {
  return `https://town-pages/v1/counts/${ukDate(now)}`;
}

// A page is kept only when every listings source answered; a page missing a failed source is built again next visit.
export function keepTownPage(sources: Record<string, SourceState>): boolean {
  return Object.values(sources).every((state) => state === "ok" || state === "off");
}

// What a town page shows. No reply is an error; listings found show even when one source failed, but an empty page
// with a failed source would wrongly say nothing is on, so that is an error too.
export function townPageState(
  sources: Record<string, SourceState> | null,
  cardCount: number,
): "full" | "empty" | "error" {
  if (sources === null) return "error";
  if (cardCount > 0) return "full";
  return keepTownPage(sources) ? "empty" : "error";
}

// Characters that must be written differently inside XML text.
function xmlText(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// The sitemap Google reads: the front page, then one town page per town, each marked as changed on today's UK date
// (town pages are rebuilt every day). `origin` is the site's own address, such as https://example.com.
export function sitemapXml(origin: string, towns: readonly Town[], today: Date): string {
  const lastmod = toUkDateTime(today).slice(0, 10);
  const pages = [`${origin}/`, ...towns.map((town) => `${origin}/whats-on/${town.slug}`)];
  const urls = pages.map((loc) => `  <url><loc>${xmlText(loc)}</loc><lastmod>${lastmod}</lastmod></url>`);
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    "</urlset>",
    "",
  ].join("\n");
}

// robots.txt: every crawler may read the site except the developer screens, and is pointed at the sitemap.
export function robotsTxt(origin: string): string {
  return `User-agent: *\nAllow: /\nDisallow: /dev\n\nSitemap: ${origin}/sitemap.xml\n`;
}
