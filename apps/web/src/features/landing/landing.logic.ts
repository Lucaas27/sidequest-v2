import {
  distanceKm,
  distanceText,
  type Listing,
  labelText,
  matchesDay,
  nearestTown,
  priceText,
  sortListings,
  type Town,
  whenText,
} from "@app/shared";

export type StoreLinks = { appStore: string | null; googlePlay: string | null };

// `lead` is the small line above the store name on the button; `text` is the whole thing, read out as one.
export type DownloadButton = { store: string; lead: string; text: string; href: string | null };

// Only a plain https address is ever linked, so a mistake in the config cannot make a link that runs code.
const httpsAddress = /^https:\/\/[^\s/]+\S*$/;
const safe = (href: string | null) => (href && httpsAddress.test(href) ? href : null);

const stores = [
  { key: "appStore", store: "App Store", live: "Download on the", soon: "Coming soon on the" },
  { key: "googlePlay", store: "Google Play", live: "Get it on", soon: "Coming soon on" },
] as const;

export function downloadButtons(links: StoreLinks): DownloadButton[] {
  return stores.map(({ key, store, live, soon }) => {
    const href = safe(links[key]);
    const lead = href ? live : soon;
    return { store, lead, text: `${lead} ${store}`, href };
  });
}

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
    return { slug, name, count, text: `${count} ${count === 1 ? "sidequest" : "sidequests"} this weekend` };
  });
}

export type LandingCard = {
  id: string;
  title: string;
  photo: string;
  when: string | null;
  price: string;
  distance: string;
  labels: { text: string; tone?: "free" }[];
};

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
  return [...featured, ...rest].slice(0, cardCount).map((listing) => ({
    id: listing.id,
    title: listing.title,
    photo: listing.photo,
    when: whenText(listing, now),
    price: priceText(listing),
    distance: distanceText(distanceKm(from, listing)),
    labels: listing.labels.map((label) =>
      label === "free" ? { text: labelText(label), tone: "free" } : { text: labelText(label) },
    ),
  }));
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
