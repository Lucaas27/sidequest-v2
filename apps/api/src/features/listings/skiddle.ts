import { type Listing, type ListingsQuery, SkiddleSearchReply, toUkDateTime } from "@app/shared";
import { skiddleToListing } from "./skiddle.logic.ts";

// Asks Skiddle's events search for events near a point and turns them into listings.
// Throws when Skiddle does not answer well, so the caller can mark the source as failed.

const searchUrl = "https://www.skiddle.com/api/v1/events/search/";
const kmPerMile = 1.609344;

export type SkiddleClient = {
  key: string;
  affiliateTag: string;
  fetch: typeof globalThis.fetch;
  now: Date;
};

export async function fetchSkiddle(query: ListingsQuery, client: SkiddleClient): Promise<Listing[]> {
  const url = new URL(searchUrl);
  url.searchParams.set("api_key", client.key);
  url.searchParams.set("latitude", String(query.lat));
  url.searchParams.set("longitude", String(query.lng));
  // Skiddle's radius is in miles.
  url.searchParams.set("radius", String(Math.round((query.km / kmPerMile) * 10) / 10));
  url.searchParams.set("minDate", toUkDateTime(client.now).slice(0, 10));
  url.searchParams.set("order", "date");
  url.searchParams.set("description", "1");
  url.searchParams.set("limit", "100");

  const res = await client.fetch(url.toString(), { headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(`Skiddle answered ${res.status}`);
  const reply = SkiddleSearchReply.parse(await res.json());
  if (reply.error !== undefined && Number(reply.error) !== 0) throw new Error("Skiddle reply has an error flag");

  const options = { affiliateTag: client.affiliateTag, now: client.now };
  return reply.results.map((event) => skiddleToListing(event, options)).filter((l) => l !== null);
}
