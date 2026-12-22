import { listingsQueryFrom } from "@app/shared";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { type ListingsOptions, listingsCacheControl, listingsNear } from "./listings.ts";

// GET /listings?lat&lng&km: real Skiddle events and Viator experiences near a point. Provider keys stay on the server.

const badQuery = "Send lat (-90 to 90), lng (-180 to 180) and km (1 to 50) as numbers.";

export function listingsRoute(options: ListingsOptions) {
  // Public listings, no sign-in: any web page (the app's web version) may read them.
  return new Hono().use("/listings", cors({ origin: "*", allowMethods: ["GET"] })).get("/listings", async (c) => {
    const parsed = listingsQueryFrom(new URL(c.req.url).searchParams);
    if (!parsed.success) return c.json({ error: "bad_query", message: badQuery }, 400);

    const reply = await listingsNear(parsed.data, options);
    // The age of a kept answer counts towards max-age, so a phone does not keep it for another full half hour.
    const age = Math.max(0, Math.floor((options.now().getTime() - Date.parse(reply.fetchedAt)) / 1000));
    return Response.json(reply, { headers: { "cache-control": listingsCacheControl, age: String(age) } });
  });
}
