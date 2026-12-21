import {
  distanceKm,
  type Listing,
  type ListingsQuery,
  toUkDateTime,
  type ViatorLocation,
  ViatorLocationsReply,
  type ViatorProduct,
  ViatorProductDetails,
  ViatorProductsReply,
} from "@app/shared";
import { viatorDestinationFor, viatorToListing } from "./viator.logic.ts";

// Asks Viator for experiences in the destination of the town nearest a point and turns them into listings.
// Throws when the search or the places call fails, so the caller can mark the source as failed.

// Each product needs its own details call (the bulk call is not open to our key), so only the top ones are read.
// Search, details and places stay well inside a Worker's 50 outside calls.
const productsToRead = 30;

export type ViatorClient = {
  key: string;
  // 'https://api.viator.com/partner', or the test service 'https://api.sandbox.viator.com/partner'.
  baseUrl: string;
  fetch: typeof globalThis.fetch;
  now: Date;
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

// Fills in a search product with its pricing type and start points. A product whose details do not come
// back is kept as it is; with no start point it is dropped later.
async function withDetails(client: ViatorClient, product: ViatorProduct): Promise<ViatorProduct> {
  try {
    const res = await client.fetch(`${client.baseUrl}/products/${encodeURIComponent(product.productCode)}`, {
      headers: headers(client.key),
    });
    if (!res.ok) return product;
    const details = ViatorProductDetails.parse(await res.json());
    return { ...product, pricingInfo: details.pricingInfo, logistics: details.logistics };
  } catch {
    return product;
  }
}

function firstStartRef(product: ViatorProduct): string | undefined {
  return product.logistics?.start?.[0]?.location.ref;
}

export async function fetchViator(query: ListingsQuery, client: ViatorClient): Promise<Listing[]> {
  const destination = viatorDestinationFor(query);
  if (destination === null) return [];

  const search = ViatorProductsReply.parse(
    await post(client, "/products/search", {
      filtering: { destination },
      sorting: { sort: "TRAVELER_RATING", order: "DESCENDING" },
      pagination: { start: 1, count: productsToRead },
      currency: "GBP",
    }),
  );
  const products = await Promise.all(search.products.map((p) => withDetails(client, p)));

  const refs = [...new Set(products.map(firstStartRef).filter((r) => r !== undefined))];
  let places = new Map<string, ViatorLocation>();
  if (refs.length > 0) {
    const reply = ViatorLocationsReply.parse(await post(client, "/locations/bulk", { locations: refs }));
    places = new Map(reply.locations.map((l) => [l.reference, l]));
  }

  const now = toUkDateTime(client.now);
  return products
    .map((p) => {
      const ref = firstStartRef(p);
      return viatorToListing(p, ref === undefined ? undefined : places.get(ref), { now });
    })
    .filter((l) => l !== null)
    .filter((l) => distanceKm(query, l) <= query.km);
}
