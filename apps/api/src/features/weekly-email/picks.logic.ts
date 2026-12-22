import { distanceKm, type Listing, matchesDay, sortListings, type Town } from "@app/shared";

// The rules for the weekly email's picks, and where their links go.

const days = ["fri", "sat", "sun"] as const;
// The same distance the app and the website use for a town.
const townKm = 25;
const maxPicks = 6;
const maxPerDay = 2;

const sameTitle = (listing: Listing) => listing.title.trim().replace(/\s+/g, " ").toLowerCase();

// Up to six things to do near a town on the coming Friday, Saturday and Sunday, soonest first.
// Each day gets two at first, then the soonest of the rest fill any spare places. An event on for several days
// counts under the first of them. `now` is meant to be the Thursday before, when the picks are made.
export function weeklyPicks(listings: readonly Listing[], town: Town, now: Date | string): Listing[] {
  const seen = new Set<string>();
  const candidates = sortListings(listings, town).flatMap((listing) => {
    // matchesDay leaves out anything without a confirmed date.
    const day = days.find((one) => matchesDay(listing, one, now));
    if (!day || distanceKm(town, listing) > townKm || seen.has(sameTitle(listing))) return [];
    seen.add(sameTitle(listing));
    return [{ listing, day }];
  });
  const first = days.flatMap((day) => candidates.filter((one) => one.day === day).slice(0, maxPerDay));
  const spare = candidates.filter((one) => !first.includes(one)).slice(0, maxPicks - first.length);
  return sortListings(
    [...first, ...spare].map((one) => one.listing),
    town,
  );
}

function parsed(address: string): URL | null {
  return URL.canParse(address) ? new URL(address) : null;
}

// The website's address for links in emails: WEB_URL when it is set, else the website beside the API on workers.dev
// (sidequest-api-staging.name.workers.dev has sidequest-web-staging.name.workers.dev). null when neither gives one;
// weeklyEmail then refuses to write the email.
export function webOrigin(apiOrigin: string, webUrl?: string): string | null {
  if (webUrl) {
    const url = parsed(webUrl);
    return url && /^https?:$/.test(url.protocol) ? url.origin : null;
  }
  const api = parsed(apiOrigin);
  if (!api?.hostname.endsWith(".workers.dev")) return null;
  const [name = "", ...rest] = api.hostname.split(".");
  // The last -api- is the app's own: the part before it is the app's name, which may hold another.
  const webName = name.replace(/^(.*)-api-/, "$1-web-");
  return webName === name ? null : `https://${[webName, ...rest].join(".")}`;
}
