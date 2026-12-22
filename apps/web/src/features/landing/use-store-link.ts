import { StoreLinksReply } from "@app/shared";
import { useEffect, useState } from "react";
import { type StoreLinks, storeLinkFromLookup } from "../../site/site.logic";

const none: StoreLinks = { appStore: null, googlePlay: null };

// The links the site's Worker found (see site/store-links.server.ts).
async function readLinks(url: string, fetcher: typeof fetch): Promise<StoreLinks> {
  const response = await fetcher(url);
  if (!response.ok) throw new Error(`store links answered ${response.status}`);
  return StoreLinksReply.parse(await response.json());
}

// Asks Apple for the app by its bundle ID in one storefront (a country). Google Play has no such lookup.
async function askApple(bundleId: string, country: string, fetcher: typeof fetch): Promise<StoreLinks> {
  const response = await fetcher(
    `https://itunes.apple.com/lookup?bundleId=${encodeURIComponent(bundleId)}&country=${encodeURIComponent(country)}`,
  );
  return { appStore: storeLinkFromLookup(await response.json()), googlePlay: null };
}

/**
 * The app's page in each store. A link set by hand wins. Otherwise the links are read from `url` (the website's
 * /whats-on/store-links.json); when that is left out or cannot be read, the page asks Apple itself. A store without a
 * link says "coming soon", so the page needs no change when the app goes live.
 */
export function useStoreLinks({
  bundleId,
  setByHand,
  country,
  url,
  fetcher = fetch,
}: {
  bundleId: string;
  setByHand: StoreLinks;
  country: string;
  url?: string;
  fetcher?: typeof fetch;
}): StoreLinks {
  const [found, setFound] = useState(none);
  const { appStore, googlePlay } = setByHand;

  useEffect(() => {
    // Without the site's address only Apple can be asked, so an App Store link set by hand leaves nothing to find.
    if (appStore && (googlePlay || !url)) return;
    let current = true;
    const find = async () => {
      if (url) {
        try {
          return await readLinks(url, fetcher);
        } catch (error) {
          console.warn("front page: could not read the store links", error);
        }
      }
      return appStore ? none : askApple(bundleId, country, fetcher);
    };
    find()
      .then((links) => {
        if (current) setFound(links);
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [bundleId, appStore, googlePlay, country, url, fetcher]);

  return { appStore: appStore ?? found.appStore, googlePlay: googlePlay ?? found.googlePlay };
}
