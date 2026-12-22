import {
  appListingUrl,
  bookingFeeText,
  type Listing,
  type ListingsReply,
  placeText,
  sourceName,
  type Town,
} from "@app/shared";
import { type SiteCard, siteCard } from "../../site/site.logic";
import { appScheme } from "../../store-links";
import { keepTownPage } from "./town-page.logic";

// The rules for a pick's own page, /whats-on/<town>/<listing id>. Wording follows design/details.html.

export type PickPageState = { kind: "full"; listing: Listing } | { kind: "gone" } | { kind: "error" };

// What a pick's page shows. A listing that was found always shows. A missing one has gone only when every source
// answered; otherwise it may still be on, so that is an error.
export function pickPageState(reply: ListingsReply | null, id: string): PickPageState {
  if (reply === null) return { kind: "error" };
  const listing = reply.listings.find((one) => one.id === id);
  if (listing) return { kind: "full", listing };
  return keepTownPage(reply.sources) ? { kind: "gone" } : { kind: "error" };
}

export type PickPageView = {
  title: string;
  photo: string;
  labels: SiteCard["labels"];
  from: string;
  when: string;
  price: string;
  priceNote: string | null;
  ages: string | null;
  place: string;
  // The venue, when `place` says where to meet instead.
  venue: string | null;
  description: string;
  appUrl: string;
  bookLabel: string;
  bookUrl: string;
  feeNote: string;
  // One line for link previews.
  summary: string;
};

export function pickPageView(listing: Listing, town: Town, now: Date | string): PickPageView {
  const card = siteCard(listing, town, now);
  const source = sourceName(listing.source);
  const when = card.when ?? "Date not confirmed yet";
  const venue = `${listing.venue}, ${listing.area}`;
  return {
    title: card.title,
    photo: card.photo,
    labels: listing.outdoor ? [...card.labels, { text: "Outdoors" }] : card.labels,
    from: `From: ${source}`,
    when,
    price: card.price,
    // A price note such as 'Free entry' is already the price text; only add notes like 'per adult'.
    priceNote: listing.priceGBP > 0 ? listing.priceNote : null,
    ages: listing.ages,
    place: placeText(listing),
    // A stop on a tour is not where it takes place, so it is not given as the venue.
    venue: listing.meetingPoint && !listing.approxPlace ? venue : null,
    description: listing.description,
    appUrl: appListingUrl(appScheme, listing.id, town.slug),
    bookLabel: `Book on ${source}`,
    bookUrl: listing.bookUrl,
    feeNote: bookingFeeText(listing.source),
    summary: `${when} · ${card.price} · ${listing.approxPlace ? town.name : venue}`,
  };
}
