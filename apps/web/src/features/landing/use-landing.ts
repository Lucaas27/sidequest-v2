import { type Listing, sampleListings, sampleNow, sampleTowns, ukTowns } from "@app/shared";
import { useMemo } from "react";
import type { StoreLinks } from "../../site/site.logic";
import { allTownLinks, countedTiles, landingCards, townTiles } from "./landing.logic";
import { landingCss } from "./landing.styles";
import { useStoreLink } from "./use-store-link";
import { useTownCounts } from "./use-town-counts";

const sample = sampleListings();

// The sample listings at the sample "now" fill the cards. The town tiles count those sample listings too, unless
// `countsUrl` is given (the live site): then they show the real weekend counts read from it, or no numbers. The dev
// page passes fake listings instead, or null for none, which leaves the town tiles without counts.
export function useLanding({
  listings = sample,
  countsUrl,
  bundleId,
  links,
  country,
  fetcher,
}: {
  listings?: Listing[] | null;
  countsUrl?: string;
  bundleId: string;
  links: StoreLinks;
  country: string;
  fetcher?: typeof fetch;
}) {
  const appStore = useStoreLink(bundleId, links.appStore, country, fetcher);
  const counts = useTownCounts(countsUrl, fetcher);
  const page = useMemo(() => {
    const towns = ukTowns();
    return {
      cards: landingCards(listings ?? [], sampleTowns(), sampleNow),
      towns: countsUrl ? countedTiles(towns, counts) : townTiles(towns, listings, sampleNow),
      allTowns: allTownLinks(towns),
      css: landingCss(),
    };
  }, [listings, countsUrl, counts]);
  return { ...page, links: { appStore, googlePlay: links.googlePlay } };
}
