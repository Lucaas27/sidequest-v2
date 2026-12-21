import { type Listing, sampleListings, sampleNow, sampleTowns } from "@app/shared";
import { useMemo } from "react";
import type { StoreLinks } from "../../site/site.logic";
import { landingCards, townWeekendCounts } from "./landing.logic";
import { landingCss } from "./landing.styles";
import { useStoreLink } from "./use-store-link";

const sample = sampleListings();

// Data on the page first: the sample listings at the sample "now", no listings server. The dev page passes fake
// listings instead.
export function useLanding({
  listings = sample,
  bundleId,
  links,
  country,
  fetcher,
}: {
  listings?: Listing[];
  bundleId: string;
  links: StoreLinks;
  country: string;
  fetcher?: typeof fetch;
}) {
  const appStore = useStoreLink(bundleId, links.appStore, country, fetcher);
  const page = useMemo(() => {
    const towns = sampleTowns();
    return {
      cards: landingCards(listings, towns, sampleNow),
      towns: townWeekendCounts(listings, towns, sampleNow),
      css: landingCss(),
    };
  }, [listings]);
  return { ...page, links: { appStore, googlePlay: links.googlePlay } };
}
