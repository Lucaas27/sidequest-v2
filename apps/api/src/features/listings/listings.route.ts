import {
  type Listing,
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
import { fetchViator } from "./viator.ts";
import { addForecasts } from "./weather.ts";

// GET /listings?lat&lng&km: real Skiddle events and Viator experiences near a point. Provider keys stay on the server.

export type ListingsRouteOptions = {
  // Skiddle access key. Without it Skiddle is 'off' and gives nothing.
  key: string | undefined;
  affiliateTag: string;
  // Viator access key and address. Without a key (or without these options) Viator is 'off'.
  // limitMs is how long Viator may take before it counts as failed; tests use a short one.
  viator?: { key: string | undefined; baseUrl: string; limitMs?: number };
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

type SourceResult = { state: SourceState; listings: Listing[] };

// One provider's listings. A missing key is 'off'; any problem is 'failed' and never stops the other provider.
async function fromSource(name: string, key: string | undefined, ask: (key: string) => Promise<Listing[]>) {
  if (!key) return { state: "off", listings: [] } satisfies SourceResult;
  try {
    return { state: "ok", listings: await ask(key) } satisfies SourceResult;
  } catch (err) {
    // Expected now and then, so a warning, not an error line.
    console.warn(`${name} search failed:`, err instanceof Error ? err.message : "unknown");
    return { state: "failed", listings: [] } satisfies SourceResult;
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
    const viator = options.viator;
    const [skiddle, tours] = await Promise.all([
      fromSource("Skiddle", options.key, (k) => fetchSkiddle(query, { ...options, key: k, now })),
      fromSource("Viator", viator?.key, (k) =>
        fetchViator(query, {
          key: k,
          baseUrl: viator?.baseUrl ?? "",
          fetch: options.fetch,
          now,
          limitMs: viator?.limitMs,
        }),
      ),
    ]);
    // After the providers: a weather failure only leaves listings without a forecast.
    const weather = await addForecasts([...skiddle.listings, ...tours.listings], { fetch: options.fetch, now });
    const reply = ListingsReply.parse({
      listings: sortListings(weather.listings, query),
      fetchedAt: toUkDateTime(now),
      sources: { skiddle: skiddle.state, viator: tours.state },
    });

    const res = Response.json(reply, { headers: { "cache-control": `public, max-age=${keepSeconds}` } });
    // A failed source or forecast is not kept, so the next call tries again.
    if (skiddle.state !== "failed" && tours.state !== "failed" && !weather.failed) {
      await options.cache.put(key, res.clone());
    }
    return res;
  });
}
