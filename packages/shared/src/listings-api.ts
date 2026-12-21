import { z } from "zod";
import { LatLng, Listing } from "./listing.ts";

// How the phone asks our server for listings near a point, and what the server sends back.
// The server serves GET /listings?lat=..&lng=..&km=..

export const ListingsQuery = LatLng.extend({
  km: z.number().min(1).max(50),
});
export type ListingsQuery = z.infer<typeof ListingsQuery>;

// A search param as a finite number. Missing, blank or not-quite-a-number text is left out, so the check fails.
function numberFrom(text: string | null): number | undefined {
  if (text === null || text.trim() === "") return undefined;
  const n = Number(text);
  return Number.isFinite(n) ? n : undefined;
}

export function listingsQueryFrom(params: URLSearchParams) {
  return ListingsQuery.safeParse({
    lat: numberFrom(params.get("lat")),
    lng: numberFrom(params.get("lng")),
    km: numberFrom(params.get("km")),
  });
}

// 'off' means the server has no access key for that provider; 'failed' means the provider did not answer well.
export const SourceState = z.enum(["ok", "off", "failed"]);
export type SourceState = z.infer<typeof SourceState>;

export const ListingsReply = z.object({
  listings: z.array(Listing),
  // UK time (+00:00 or +01:00) or any ISO time with an offset or Z.
  fetchedAt: z.iso.datetime({ offset: true }),
  sources: z.object({
    skiddle: SourceState,
    viator: SourceState,
  }),
});
export type ListingsReply = z.infer<typeof ListingsReply>;
