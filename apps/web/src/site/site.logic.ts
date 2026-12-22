import { distanceKm, distanceText, type LatLng, type Listing, labelText, priceText, whenText } from "@app/shared";

// Rules shared by the website's pages: the store buttons and the text on a listing card.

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
