import { type Listing, matchesDay, nearestTown, sortListings, type Town } from "@app/shared";
import { type SiteCard, siteCard } from "../../site/site.logic";

export type TownCount = { slug: string; name: string; count: number; text: string };

// How many listings are on this weekend in each town, in the order the towns are given. A listing belongs to the
// town whose centre is nearest.
export function townWeekendCounts(
  listings: readonly Listing[],
  towns: readonly Town[],
  now: Date | string,
): TownCount[] {
  const counts = new Map<string, number>();
  for (const listing of listings) {
    if (!matchesDay(listing, "weekend", now)) continue;
    const town = nearestTown(listing, towns);
    if (town) counts.set(town.slug, (counts.get(town.slug) ?? 0) + 1);
  }
  return towns.map(({ slug, name }) => {
    const count = counts.get(slug) ?? 0;
    return { slug, name, count, text: countText(count) };
  });
}

// A tile's line for a known weekend count: '1 sidequest this weekend', '42 sidequests this weekend'.
function countText(count: number): string {
  return `${count} ${count === 1 ? "sidequest" : "sidequests"} this weekend`;
}

// What a tile says when it has no number.
const noCountText = "What’s on this weekend";

export type TownLink = { slug: string; name: string; href: string };

// A link to each town's page, in the order the towns are given.
export function townLinks(towns: readonly Town[]): TownLink[] {
  return towns.map(({ slug, name }) => ({ slug, name, href: `/whats-on/${slug}` }));
}

// The 'All towns' list: a link to every town, sorted by name.
export function allTownLinks(towns: readonly Town[]): TownLink[] {
  return townLinks(towns).sort((a, b) => a.name.localeCompare(b.name, "en-GB"));
}

// The eight towns the approved mockup tiles, in its order.
const tileSlugs = ["london", "manchester", "leeds", "birmingham", "glasgow", "bristol", "edinburgh", "liverpool"];

export function tileTowns(towns: readonly Town[]): Town[] {
  return tileSlugs.flatMap((slug) => towns.filter((town) => town.slug === slug));
}

export type TownTile = TownLink & { text: string };

// The 'What's on near you' tiles. With sample listings (the goal-1 front page) each tile gives its sample weekend
// count; with none (null) it just says what it opens.
export function townTiles(towns: readonly Town[], listings: readonly Listing[] | null, now: Date | string): TownTile[] {
  const tiles = tileTowns(towns);
  const texts = listings ? townWeekendCounts(listings, tiles, now).map((count) => count.text) : [];
  return townLinks(tiles).map((link, index) => ({ ...link, text: texts[index] ?? noCountText }));
}

// The tiles with the real weekend counts from /town-counts.json, by town slug. A town without a number (its listings
// could not be read, or the counts are not known yet or at all) just says what it opens.
export function countedTiles(towns: readonly Town[], counts: Readonly<Record<string, number>> | null): TownTile[] {
  return townLinks(tileTowns(towns)).map((link) => {
    const count = counts?.[link.slug];
    return { ...link, text: count === undefined ? noCountText : countText(count) };
  });
}

export type LandingCard = SiteCard;

// The three listings the approved mockup shows, all in Leeds, the town the sample data is set in.
const featuredIds = ["lds-christmas-night-market", "lds-ghosts-lantern-walk", "lds-relaxed-panto"];
const cardTown = "leeds";
const cardCount = 3;

// Up to three sample cards: the mockup's three when they are there, then the soonest of the rest.
// Distances are measured from the centre of Leeds.
export function landingCards(listings: readonly Listing[], towns: readonly Town[], now: Date | string): LandingCard[] {
  const town = towns.find((t) => t.slug === cardTown) ?? towns[0];
  const from = town ? { lat: town.lat, lng: town.lng } : { lat: 0, lng: 0 };
  const featured = featuredIds.flatMap((id) => listings.filter((listing) => listing.id === id));
  const rest = sortListings(
    listings.filter((listing) => !featuredIds.includes(listing.id)),
    from,
  );
  return [...featured, ...rest].slice(0, cardCount).map((listing) => siteCard(listing, from, now));
}

/**
 * The store page in Apple's answer to a lookup by bundle ID, or null. Apple answers with no result until the app is
 * live, and only a page on apps.apple.com over https is ever used.
 */
export function storeLinkFromLookup(answer: unknown): string | null {
  const first = (answer as { results?: unknown[] } | null)?.results?.[0];
  const url = (first as { trackViewUrl?: unknown } | undefined)?.trackViewUrl;

  if (typeof url !== "string") {
    return null;
  }

  try {
    const parsed = new URL(url);

    return parsed.protocol === "https:" && parsed.hostname === "apps.apple.com" ? url : null;
  } catch {
    return null;
  }
}
