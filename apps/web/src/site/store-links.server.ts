import { KeptStoreLinks } from "@app/shared";
import { bundleId as appBundleId, storeCountry, storeLinks } from "../store-links";
import type { PageCache } from "./page-cache";
import { playStorePage, readAppleAnswer, readGoogleStatus, type StoreAnswer, type StoreLinks } from "./site.logic";

// Finds the app's page in the App Store and Google Play by asking both stores, so nobody has to change the website on
// launch day. The front page reads the result at /whats-on/store-links.json and the town pages are built with it.

const limitMs = 3000;
const noAnswer: StoreAnswer = { link: null, clear: false };

async function askApple(fetcher: typeof fetch, bundleId: string, country: string): Promise<StoreAnswer> {
  const query = `bundleId=${encodeURIComponent(bundleId)}&country=${encodeURIComponent(country)}`;
  try {
    const response = await fetcher(`https://itunes.apple.com/lookup?${query}`, {
      signal: AbortSignal.timeout(limitMs),
    });
    if (!response.ok) {
      console.warn(`store links: Apple answered ${response.status}`);
      return noAnswer;
    }
    const answer = readAppleAnswer(await response.json());
    if (!answer.clear) console.warn("store links: Apple's answer was unclear");
    return answer;
  } catch (error) {
    console.warn("store links: asking Apple failed", error);
    return noAnswer;
  }
}

async function askGoogle(fetcher: typeof fetch, bundleId: string, country: string): Promise<StoreAnswer> {
  try {
    // A redirect is not followed: it could end on some other page that answers 200.
    const response = await fetcher(`${playStorePage(bundleId)}&gl=${encodeURIComponent(country.toUpperCase())}`, {
      redirect: "manual",
      signal: AbortSignal.timeout(limitMs),
    });
    // Only the status is needed; the page itself is large and is not read.
    response.body?.cancel().catch(() => {});
    const answer = readGoogleStatus(response.status, bundleId);
    if (!answer.clear) console.warn(`store links: Google Play answered ${response.status}`);
    return answer;
  } catch (error) {
    console.warn("store links: asking Google Play failed", error);
    return noAnswer;
  }
}

// The app's store pages. A link set by hand wins and its store is not asked. What the stores said is kept for an hour,
// or for five minutes when one of them failed or was unclear.
export async function findStoreLinks({
  fetcher,
  cache,
  setByHand = storeLinks,
  bundleId = appBundleId,
  country = storeCountry,
}: {
  fetcher: typeof fetch;
  cache: PageCache;
  setByHand?: StoreLinks;
  bundleId?: string;
  country?: string;
}): Promise<KeptStoreLinks> {
  const asked = (["appStore", "googlePlay"] as const).filter((store) => !setByHand[store]);
  if (asked.length === 0) return { links: setByHand, whole: true };
  const withSetByHand = ({ links, whole }: KeptStoreLinks): KeptStoreLinks => ({
    links: { appStore: setByHand.appStore ?? links.appStore, googlePlay: setByHand.googlePlay ?? links.googlePlay },
    whole,
  });

  const key = `https://store-links/v1/${country}/${bundleId}/${asked.join("+")}`;
  const kept = await cache.match(key);
  if (kept) {
    const parsed = KeptStoreLinks.safeParse(await kept.json().catch(() => null));
    if (parsed.success) return withSetByHand(parsed.data);
  }

  const notAsked: StoreAnswer = { link: null, clear: true };
  const [apple, google] = await Promise.all([
    setByHand.appStore ? notAsked : askApple(fetcher, bundleId, country),
    setByHand.googlePlay ? notAsked : askGoogle(fetcher, bundleId, country),
  ]);
  const found: KeptStoreLinks = {
    links: { appStore: apple.link, googlePlay: google.link },
    whole: apple.clear && google.clear,
  };
  const seconds = found.whole ? 3600 : 300;
  await cache.put(key, Response.json(found, { headers: { "cache-control": `public, max-age=${seconds}` } }));
  return withSetByHand(found);
}

// /whats-on/store-links.json, a StoreLinksReply. Browsers keep it for five minutes only, so they never add another
// hour to the one the Worker keeps it for.
export function storeLinksResponse({ links }: KeptStoreLinks): Response {
  return new Response(JSON.stringify(links), {
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=300" },
  });
}
