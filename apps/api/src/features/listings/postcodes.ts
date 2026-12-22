import type { ViatorLocation } from "@app/shared";
import { z } from "zod";
import { postcodeProvider } from "./viator.logic.ts";

// Where UK postcodes are, from Postcodes.io: free, no key, up to 100 in one call. It only improves a listing's
// position, so any problem gives no places rather than an error, and it is not waited for long.

const lookupUrl = "https://api.postcodes.io/postcodes";
const limitMs = 3_000;

const PostcodesReply = z.object({
  result: z.array(
    z.object({
      query: z.string(),
      result: z
        .object({
          latitude: z.number().nullable(),
          longitude: z.number().nullable(),
          admin_district: z.string().nullable().optional(),
        })
        .nullable(),
    }),
  ),
});

export async function fetchPostcodes(
  postcodes: readonly string[],
  fetch: typeof globalThis.fetch,
): Promise<Map<string, ViatorLocation>> {
  const places = new Map<string, ViatorLocation>();
  const asked = [...new Set(postcodes)].slice(0, 100);
  if (asked.length === 0) return places;
  try {
    const res = await fetch(lookupUrl, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ postcodes: asked }),
      signal: AbortSignal.timeout(limitMs),
    });
    if (!res.ok) throw new Error(`Postcodes.io answered ${res.status}`);
    for (const { query, result } of PostcodesReply.parse(await res.json()).result) {
      if (result === null || result.latitude === null || result.longitude === null) continue;
      // 'Bristol, City of' reads better as 'Bristol'.
      const area = result.admin_district?.split(",")[0]?.trim();
      places.set(query, {
        provider: postcodeProvider,
        reference: query,
        name: query,
        ...(area ? { address: { administrativeArea: area } } : {}),
        center: { latitude: result.latitude, longitude: result.longitude },
      });
    }
  } catch (err) {
    console.warn("Postcode lookup failed:", err instanceof Error ? err.message : "unknown");
  }
  return places;
}
