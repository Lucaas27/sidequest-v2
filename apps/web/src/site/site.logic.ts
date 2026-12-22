import {
  distanceKm,
  distanceText,
  type LatLng,
  type Listing,
  labelText,
  priceText,
  type StoreLinksReply,
  whenText,
} from "@app/shared";

// Rules shared by the website's pages: the store buttons and the text on a listing card.

export type StoreLinks = StoreLinksReply;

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

// What one store said: the app's page there, or null. `clear` is false when the answer does not tell whether the app
// is listed.
export type StoreAnswer = { link: string | null; clear: boolean };

// Apple says no clearly with an empty list of results.
export function readAppleAnswer(answer: unknown): StoreAnswer {
  const link = storeLinkFromLookup(answer);
  const results = (answer as { results?: unknown } | null)?.results;
  return { link, clear: link !== null || (Array.isArray(results) && results.length === 0) };
}

// The app's page in Google Play, whether or not it is there yet.
export function playStorePage(bundleId: string): string {
  return `https://play.google.com/store/apps/details?id=${encodeURIComponent(bundleId)}`;
}

// Google Play has no lookup, so the status of the app's page is the answer: 200 is listed, 404 is not.
export function readGoogleStatus(status: number, bundleId: string): StoreAnswer {
  if (status === 200) return { link: playStorePage(bundleId), clear: true };
  return { link: null, clear: status === 404 };
}

export type SiteCard = {
  id: string;
  title: string;
  photo: string;
  when: string | null;
  price: string;
  distance: string;
  labels: { text: string; tone?: "free" }[];
};

// What a listing card on the website says, with the distance measured from `from`.
export function siteCard(listing: Listing, from: LatLng, now: Date | string): SiteCard {
  return {
    id: listing.id,
    title: listing.title,
    photo: listing.photo,
    when: whenText(listing, now),
    price: priceText(listing),
    distance: distanceText(distanceKm(from, listing), listing),
    labels: listing.labels.map((label) =>
      label === "free" ? { text: labelText(label), tone: "free" } : { text: labelText(label) },
    ),
  };
}
