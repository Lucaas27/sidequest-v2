import { ListingsReply, ukTowns } from "@app/shared";
import { createElement, type ReactElement } from "react";
import { renderToString } from "react-dom/server";
import { PageDocument } from "../../site/page-document";
import { storeLinks } from "../../store-links";
import {
  eventsJsonLd,
  keepTownPage,
  robotsTxt,
  scriptJson,
  sitemapXml,
  slugFromPath,
  townFromSlug,
  townPageCacheKey,
  townPageListings,
  townPageState,
  townPageText,
  weekendListings,
} from "./town-page.logic";
import { TownNotFound, TownPage } from "./town-page.screen";

// Serves /whats-on/<slug>: this weekend's listings for one town, built on the server from our API and kept for the
// rest of the UK day.

// The API Worker, reached through a Cloudflare service binding rather than a public address.
export type ServiceBinding = { fetch(input: string | Request, init?: RequestInit): Promise<Response> };
// The part of caches.default the page uses.
export type PageCache = {
  match(key: string): Promise<Response | undefined>;
  put(key: string, response: Response): Promise<void>;
};

const townKm = 25;

function htmlResponse(page: ReactElement, status: number, cacheControl: string): Response {
  return new Response(`<!DOCTYPE html>${renderToString(page)}`, {
    status,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": cacheControl },
  });
}

// This weekend's listings near the town, or null when the API could not give a full answer.
async function askListings(api: ServiceBinding, lat: number, lng: number): Promise<ListingsReply | null> {
  try {
    const response = await api.fetch(`https://api/listings?lat=${lat}&lng=${lng}&km=${townKm}`);
    if (!response.ok) {
      console.warn(`town page: listings answered ${response.status}`);
      return null;
    }
    const reply = ListingsReply.safeParse(await response.json());
    if (!reply.success) {
      console.warn("town page: listings reply did not match ListingsReply");
      return null;
    }
    return reply.data;
  } catch (error) {
    console.warn("town page: listings ask failed", error);
    return null;
  }
}

export async function handleTownPage(
  request: Request,
  { api, cache, now }: { api: ServiceBinding; cache: PageCache; now: Date },
): Promise<Response> {
  const address = new URL(request.url);
  const slug = slugFromPath(address.pathname);
  const town = slug === null ? null : townFromSlug(slug, ukTowns());
  if (!town) {
    const page = createElement(PageDocument, { title: "Town not found" }, createElement(TownNotFound));
    return htmlResponse(page, 404, "public, max-age=3600");
  }

  const key = townPageCacheKey(town.slug, now);
  const kept = await cache.match(key);
  if (kept) return kept;

  const reply = await askListings(api, town.lat, town.lng);
  const listings = reply ? weekendListings(reply.listings, town, now) : [];
  const cards = reply ? townPageListings(reply.listings, town, now) : [];
  const state = townPageState(reply?.sources ?? null, cards.length);
  const text = townPageText(town, now);
  const url = `${address.origin}/whats-on/${town.slug}`;
  const events = eventsJsonLd(listings, town, url);
  const share = {
    url,
    image: cards[0]?.photo ?? null,
    jsonLd: events.numberOfItems > 0 ? scriptJson(events) : null,
  };
  const page = createElement(
    PageDocument,
    { title: text.title, description: text.description, share },
    createElement(TownPage, { town, cards, text, links: storeLinks, state }),
  );
  if (state === "error") return htmlResponse(page, 503, "no-store");
  if (!reply || !keepTownPage(reply.sources)) return htmlResponse(page, 200, "no-store");
  const response = htmlResponse(page, 200, "public, max-age=3600");
  await cache.put(key, response.clone());
  return response;
}

// The sitemap and robots.txt change at most once a day, so browsers and Google may keep them that long.
const dailyCache = "public, max-age=86400";

// /sitemap.xml: the front page and every town page, on the address the request came to.
export function handleSitemap(request: Request, now: Date): Response {
  return new Response(sitemapXml(new URL(request.url).origin, ukTowns(), now), {
    headers: { "content-type": "application/xml; charset=utf-8", "cache-control": dailyCache },
  });
}

// /robots.txt: lets crawlers in, keeps /dev out and names the sitemap on the address the request came to.
export function handleRobots(request: Request): Response {
  return new Response(robotsTxt(new URL(request.url).origin), {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": dailyCache },
  });
}
