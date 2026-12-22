import {
  distanceKm,
  type Listing,
  type ListingsQuery,
  nearestTown,
  toUkDateTime,
  ukTowns,
  type ViatorLocation,
  ViatorLocationsReply,
  type ViatorProduct,
  ViatorProductDetails,
  ViatorProductsReply,
  ViatorSchedule,
} from "@app/shared";
import { fetchPostcodes } from "./postcodes.ts";
import { startPostcode, viatorDestinationFor, viatorStop, viatorStopRefs, viatorToListing } from "./viator.logic.ts";

// Asks Viator for experiences in the destination of the town nearest a point and turns them into listings.
// Throws when the search or the places call fails, so the caller can mark the source as failed.

// Each product needs its own details call (the bulk call is not open to our key), so only the top ones are read.
// Search, details and places stay well inside a Worker's 50 outside calls.
const productsToRead = 30;
// Each listed experience needs its own schedules call too, so only the first ones (best rated) get a date.
// Skiddle 1 + search 1 + details 30 + places 1 + postcodes 1 + schedules 10 + forecasts leaves room under 50.
const schedulesToRead = 10;

// Viator's test service can take 40 seconds to answer with an error, and the phone gets nothing until every source is
// done. Good answers took 3 to 9 seconds (measured 2026-12-22), so all of Viator's calls together get this long.
const defaultLimitMs = 12_000;

export type ViatorClient = {
  key: string;
  // 'https://api.viator.com/partner', or the test service 'https://api.sandbox.viator.com/partner'.
  baseUrl: string;
  fetch: typeof globalThis.fetch;
  now: Date;
  // How long all the calls together may take; tests use a short one.
  limitMs?: number | undefined;
};

function headers(key: string): HeadersInit {
  return {
    "exp-api-key": key,
    accept: "application/json;version=2.0",
    "accept-language": "en-GB",
    "content-type": "application/json",
  };
}

async function post(client: ViatorClient, path: string, body: unknown): Promise<unknown> {
  const res = await client.fetch(`${client.baseUrl}${path}`, {
    method: "POST",
    headers: headers(client.key),
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Viator ${path} answered ${res.status}`);
  return res.json();
}

// Fills in a search product with its pricing type, start points and stops. A product whose details do not come
// back is kept as it is; with no start point or stop it is dropped later.
async function withDetails(client: ViatorClient, product: ViatorProduct): Promise<ViatorProduct> {
  try {
    const res = await client.fetch(`${client.baseUrl}/products/${encodeURIComponent(product.productCode)}`, {
      headers: headers(client.key),
    });
    if (!res.ok) return product;
    const details = ViatorProductDetails.parse(await res.json());
    return { ...product, ...details };
  } catch {
    return product;
  }
}

// When a product runs, or undefined when the schedules call fails; the product is then listed without a date.
async function scheduleOf(client: ViatorClient, productCode: string): Promise<ViatorSchedule | undefined> {
  try {
    const res = await client.fetch(`${client.baseUrl}/availability/schedules/${encodeURIComponent(productCode)}`, {
      headers: headers(client.key),
    });
    if (!res.ok) return undefined;
    return ViatorSchedule.parse(await res.json());
  } catch {
    return undefined;
  }
}

function firstStartRef(product: ViatorProduct): string | undefined {
  return product.logistics?.start?.[0]?.location.ref;
}

export async function fetchViator(query: ListingsQuery, options: ViatorClient): Promise<Listing[]> {
  const destination = viatorDestinationFor(query);
  if (destination === null) return [];

  const signal = AbortSignal.timeout(options.limitMs ?? defaultLimitMs);
  const client: ViatorClient = { ...options, fetch: (input, init) => options.fetch(input, { ...init, signal }) };

  const search = ViatorProductsReply.parse(
    await post(client, "/products/search", {
      filtering: { destination },
      sorting: { sort: "TRAVELER_RATING", order: "DESCENDING" },
      pagination: { start: 1, count: productsToRead },
      currency: "GBP",
    }),
  );
  const products = await Promise.all(search.products.map((p) => withDetails(client, p)));
  // Details that ran out of time look like products with no start point. Fail instead, so an empty reply is not kept.
  signal.throwIfAborted();

  const refs = [
    ...new Set(
      products.flatMap((p) => [firstStartRef(p), ...viatorStopRefs(p.itinerary)]).filter((r) => r !== undefined),
    ),
  ];
  const postcodes = fetchPostcodes(
    products.map(startPostcode).filter((c) => c !== undefined),
    options.fetch,
  );
  let places = new Map<string, ViatorLocation>();
  if (refs.length > 0) {
    const reply = ViatorLocationsReply.parse(await post(client, "/locations/bulk", { locations: refs }));
    places = new Map(reply.locations.map((l) => [l.reference, l]));
  }

  const postcodePlaces = await postcodes;

  const now = toUkDateTime(client.now);
  const town = nearestTown(query, ukTowns()) ?? query;
  const toListing = (p: ViatorProduct, schedule?: ViatorSchedule) => {
    const ref = firstStartRef(p);
    const start = ref === undefined ? undefined : places.get(ref);
    return viatorToListing(p, start, {
      now,
      schedule,
      stop: postcodePlaces.get(startPostcode(p) ?? "") ?? viatorStop(p, places, town),
    });
  };
  // Schedules are read only for products that make a listing near enough, so none are wasted.
  const listed = products.filter((p) => {
    const listing = toListing(p);
    return listing !== null && distanceKm(query, listing) <= query.km;
  });
  const schedules = await Promise.all(listed.slice(0, schedulesToRead).map((p) => scheduleOf(client, p.productCode)));
  return listed.map((p, i) => toListing(p, schedules[i])).filter((l) => l !== null);
}
