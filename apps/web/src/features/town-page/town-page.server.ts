import { type KeptStoreLinks, KeptTownCount, ListingsReply, type Town, type TownCounts, ukTowns } from "@app/shared";
import { createElement, type ReactElement } from "react";
import { renderToString } from "react-dom/server";
import type { PageCache } from "../../site/page-cache";
import { PageDocument } from "../../site/page-document";
import {
  eventsJsonLd,
  keepTownPage,
  robotsTxt,
  scriptJson,
  sitemapXml,
  slugFromPath,
  townCountCacheKey,
  townCountsCacheKey,
  townFromSlug,
  townPageCacheKey,
  townPageListings,
  townPageState,
  townPageText,
  ukDate,
  weekendListings,
} from "./town-page.logic";
import { TownNotFound, TownPage } from "./town-page.screen";

// Serves /whats-on/<slug>: this weekend's listings for one town, built on the server from our API and kept for the
// rest of the UK day.

// The API Worker, reached through a Cloudflare service binding rather than a public address.
export type ServiceBinding = { fetch(input: string | Request, init?: RequestInit): Promise<Response> };
// What a town page is built with. `findLinks` gives the app's store pages.
type TownPageOptions = {
  api: ServiceBinding;
  cache: PageCache;
  findLinks: () => Promise<KeptStoreLinks>;
  now: Date;
};

const townKm = 25;
// A kept town page carries its weekend count in this header, so /town-counts.json can read it from the page itself
// when the count kept beside it has gone.
const countHeader = "x-weekend-count";

export function htmlResponse(page: ReactElement, status: number, cacheControl: string): Response {
  return new Response(`<!DOCTYPE html>${renderToString(page)}`, {
    status,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": cacheControl },
  });
}

// The listings near a town, or null when the API could not give a full answer.
export async function askListings(api: ServiceBinding, lat: number, lng: number): Promise<ListingsReply | null> {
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

// The answer for an address whose town is not one of ours.
export function townNotFound(): Response {
  const page = createElement(PageDocument, { title: "Town not found" }, createElement(TownNotFound));
  return htmlResponse(page, 404, "public, max-age=3600");
}

// When a store gave no clear answer the buttons may be wrong, so a browser keeps the page for five minutes, not an hour.
// The Worker still keeps the page itself for the hour, so the listings are not read again.
function forBrowser(page: Response, linksWhole: boolean): Response {
  if (linksWhole) return page;
  const response = new Response(page.body, page);
  response.headers.set("cache-control", "public, max-age=300");
  return response;
}

export async function handleTownPage(
  request: Request,
  { api, cache, findLinks, now }: TownPageOptions,
): Promise<Response> {
  const address = new URL(request.url);
  const slug = slugFromPath(address.pathname);
  const town = slug === null ? null : townFromSlug(slug, ukTowns());
  if (!town) return townNotFound();

  const { links, whole } = await findLinks();
  const key = townPageCacheKey(town.slug, now, links);
  const kept = await cache.match(key);
  if (kept) return forBrowser(kept, whole);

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
    createElement(TownPage, { town, cards, text, links, state }),
  );
  if (state === "error") return htmlResponse(page, 503, "no-store");
  if (!reply || !keepTownPage(reply.sources)) return htmlResponse(page, 200, "no-store");
  const response = htmlResponse(page, 200, "public, max-age=3600");
  response.headers.set(countHeader, `${cards.length}`);
  await cache.put(key, response.clone());
  const count: KeptTownCount = { count: cards.length, date: ukDate(now) };
  // Cloudflare's cache follows max-age; the key already changes with the UK day, so a day is enough.
  await cache.put(
    townCountCacheKey(town.slug, now),
    Response.json(count, { headers: { "cache-control": "public, max-age=86400" } }),
  );
  return forBrowser(response, whole);
}

// One town's weekend count for today: the one kept beside its page, or else the page is built (or read from the
// cache) exactly as a visit would. Null when the listings could not all be read.
async function townCount(
  origin: string,
  town: Town,
  { api, cache, findLinks, now }: TownPageOptions,
): Promise<number | null> {
  const kept = await cache.match(townCountCacheKey(town.slug, now));
  if (kept) {
    const parsed = KeptTownCount.safeParse(await kept.json().catch(() => null));
    if (parsed.success && parsed.data.date === ukDate(now)) return parsed.data.count;
  }
  const page = await handleTownPage(new Request(`${origin}/whats-on/${town.slug}`), { api, cache, findLinks, now });
  // Only the header is needed; the page itself is not read.
  page.body?.cancel().catch(() => {});
  const header = page.headers.get(countHeader);
  return page.ok && header !== null && /^\d+$/.test(header) ? Number(header) : null;
}

// /town-counts.json: this weekend's count for each front page town, made from the same listings as the town pages.
// A town whose listings could not be read is left out. A whole answer is kept for the UK day (Cloudflare's cache
// drops it after an hour, and the kept counts make it again quickly); one with a town missing is kept for ten
// minutes, so the missing town is tried again then rather than on every visit, each try costing about 40 outside calls.
export async function handleTownCounts(
  request: Request,
  { api, cache, findLinks, now, towns }: TownPageOptions & { towns: readonly Town[] },
): Promise<Response> {
  const key = townCountsCacheKey(now);
  const kept = await cache.match(key);
  if (kept) return kept;

  const origin = new URL(request.url).origin;
  const found = await Promise.all(towns.map((town) => townCount(origin, town, { api, cache, findLinks, now })));
  const counts: TownCounts["counts"] = {};
  towns.forEach((town, index) => {
    const count = found[index];
    if (count !== null && count !== undefined) counts[town.slug] = count;
  });
  const body: TownCounts = { counts };
  const whole = Object.keys(counts).length === towns.length;
  const response = new Response(JSON.stringify(body), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": whole ? "public, max-age=3600" : "public, max-age=600",
    },
  });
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
