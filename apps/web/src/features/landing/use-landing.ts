import { type Listing, sampleListings, sampleNow, sampleTowns, ukTowns } from "@app/shared";
import { useMemo } from "react";
import type { StoreLinks } from "../../site/site.logic";
import { allTownLinks, landingCards, townTiles } from "./landing.logic";
import { landingCss } from "./landing.styles";
import { useStoreLink } from "./use-store-link";

const sample = sampleListings();

// Data on the page first: the sample listings at the sample "now", no listings server. The dev page passes fake
// listings instead, or null for none, which leaves the town tiles without counts.
export function useLanding({
  listings = sample,
  bundleId,
  links,
  country,
  fetcher,
}: {
  listings?: Listing[] | null;
  bundleId: string;
  links: StoreLinks;
  country: string;
  fetcher?: typeof fetch;
}) {
  const appStore = useStoreLink(bundleId, links.appStore, country, fetcher);
  const page = useMemo(() => {
    const towns = ukTowns();
    return {
      cards: landingCards(listings ?? [], sampleTowns(), sampleNow),
      towns: townTiles(towns, listings, sampleNow),
      allTowns: allTownLinks(towns),
      css: landingCss(),
    };
  }, [listings]);
  return { ...page, links: { appStore, googlePlay: links.googlePlay } };
}
