import { type KeptStoreLinks, ukTowns } from "@app/shared";
import { tileTowns } from "./features/landing/landing.logic";
import { handlePickPage } from "./features/town-page/pick-page.server";
import { pickFromPath } from "./features/town-page/town-page.logic";
import {
  handleRobots,
  handleSitemap,
  handleTownCounts,
  handleTownPage,
  type ServiceBinding,
} from "./features/town-page/town-page.server";
import type { PageCache } from "./site/page-cache";
import { findStoreLinks, storeLinksResponse } from "./site/store-links.server";

// The website's Worker. Town pages (/whats-on/<town>), pick pages (/whats-on/<town>/<listing id>),
// /whats-on/store-links.json (the app's pages in the stores), /sitemap.xml, /robots.txt and /town-counts.json (the front
// page's weekend counts) are built here on the server; every other address is a file from the static build (the front page, /dev and the assets), served exactly as before.

export type Env = {
  // The API Worker, through a service binding (see wrangler.jsonc).
  API: ServiceBinding;
  // The static build in ./dist.
  ASSETS: ServiceBinding;
};

// `fetcher` asks the App Store and Google Play; tests hand in a stand-in.
export function route(
  request: Request,
  env: Env,
  cache: PageCache,
  now: Date,
  fetcher: typeof fetch,
): Promise<Response> {
  const { pathname } = new URL(request.url);
  // Asked at most once per request, even when the counts build eight town pages.
  let found: Promise<KeptStoreLinks> | undefined;
  const findLinks = () => {
    found ??= findStoreLinks({ fetcher, cache });
    return found;
  };
  if (pathname === "/sitemap.xml") return Promise.resolve(handleSitemap(request, now));
  if (pathname === "/robots.txt") return Promise.resolve(handleRobots(request));
  if (pathname === "/town-counts.json") {
    return handleTownCounts(request, { api: env.API, cache, findLinks, now, towns: tileTowns(ukTowns()) });
  }
  if (pathname === "/whats-on/store-links.json") return findLinks().then(storeLinksResponse);
  if (pickFromPath(pathname)) return handlePickPage(request, { api: env.API, now });
  if (pathname.startsWith("/whats-on/")) {
    return handleTownPage(request, { api: env.API, cache, findLinks, now });
  }
  return env.ASSETS.fetch(request);
}

export default {
  fetch(request: Request, env: Env): Promise<Response> {
    // caches.default is Cloudflare's own; the DOM types this app is checked with do not know it.
    const cache = (caches as unknown as { default: PageCache }).default;
    return route(request, env, cache, new Date(), fetch);
  },
};
