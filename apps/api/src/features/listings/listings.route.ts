import {
  type ListingsQuery,
  ListingsReply,
  listingsQueryFrom,
  type SourceState,
  sortListings,
  toUkDateTime,
} from "@app/shared";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { fetchSkiddle } from "./skiddle.ts";

// GET /listings?lat&lng&km: real events near a point. Provider keys stay on the server.

export type ListingsRouteOptions = {
  // Skiddle access key. Without it Skiddle is 'off' and gives nothing.
  key: string | undefined;
  affiliateTag: string;
  fetch: typeof globalThis.fetch;
  cache: Cache;
  now: () => Date;
};

const keepSeconds = 30 * 60;
const badQuery = "Send lat (-90 to 90), lng (-180 to 180) and km (1 to 50) as numbers.";

// Nearby points share one saved reply: lat and lng rounded to 2 decimals (about 1 km), plus the distance.
function cacheKey(query: ListingsQuery): string {
  return `https://listings.cache/v1?lat=${query.lat.toFixed(2)}&lng=${query.lng.toFixed(2)}&km=${query.km}`;
}

async function skiddleListings(query: ListingsQuery, options: ListingsRouteOptions, now: Date) {
  if (!options.key) return { state: "off" as SourceState, listings: [] };
  try {
    const listings = await fetchSkiddle(query, { ...options, key: options.key, now });
    return { state: "ok" as SourceState, listings };
  } catch (err) {
    // Expected now and then, so a warning, not an error line.
    console.warn("Skiddle search failed:", err instanceof Error ? err.message : "unknown");
    return { state: "failed" as SourceState, listings: [] };
  }
}

export function listingsRoute(options: ListingsRouteOptions) {
  // Public listings, no sign-in: any web page (the app's web version) may read them.
  return new Hono().use("/listings", cors({ origin: "*", allowMethods: ["GET"] })).get("/listings", async (c) => {
    const parsed = listingsQueryFrom(new URL(c.req.url).searchParams);
    if (!parsed.success) return c.json({ error: "bad_query", message: badQuery }, 400);
    const query = parsed.data;

    const key = cacheKey(query);
    const saved = await options.cache.match(key);
    if (saved) return saved;

    const now = options.now();
    const skiddle = await skiddleListings(query, options, now);
    const reply = ListingsReply.parse({
      listings: sortListings(skiddle.listings, query),
      fetchedAt: toUkDateTime(now),
      sources: { skiddle: skiddle.state, viator: "off" },
    });

    const res = Response.json(reply, { headers: { "cache-control": `public, max-age=${keepSeconds}` } });
    if (skiddle.state !== "failed") await options.cache.put(key, res.clone());
    return res;
  });
}
