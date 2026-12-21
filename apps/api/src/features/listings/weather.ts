import { type LatLng, type Listing, OpenMeteoHourlyReply } from "@app/shared";
import { forecastAt, needsForecast, weatherPoint } from "./weather.logic.ts";

// Adds Open-Meteo forecasts to outdoor listings in the next 7 days, with one call per rounded point.
// Open-Meteo needs no key. A failed call is a warning and leaves those listings without a forecast.

const forecastUrl = "https://api.open-meteo.com/v1/forecast";
// Keeps the number of outside calls in one request small.
const mostPoints = 10;

export type WeatherClient = {
  fetch: typeof globalThis.fetch;
  now: Date;
};

async function fetchForecast(point: LatLng, client: WeatherClient): Promise<OpenMeteoHourlyReply> {
  const url = new URL(forecastUrl);
  url.searchParams.set("latitude", String(point.lat));
  url.searchParams.set("longitude", String(point.lng));
  url.searchParams.set("hourly", "temperature_2m,weather_code");
  url.searchParams.set("timezone", "Europe/London");
  // Today plus 7 days, so a start 7 days from now is still covered.
  url.searchParams.set("forecast_days", "8");
  const res = await client.fetch(url.toString(), { headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(`Open-Meteo answered ${res.status}`);
  return OpenMeteoHourlyReply.parse(await res.json());
}

// failed is true when any forecast call went wrong, so the caller can choose not to keep the reply.
export async function addForecasts(
  listings: Listing[],
  client: WeatherClient,
): Promise<{ listings: Listing[]; failed: boolean }> {
  const points = new Map<string, LatLng>();
  for (const listing of listings) {
    if (!needsForecast(listing, client.now)) continue;
    const point = weatherPoint(listing);
    const key = `${point.lat},${point.lng}`;
    if (!points.has(key) && points.size < mostPoints) points.set(key, point);
  }
  if (points.size === 0) return { listings, failed: false };

  let failed = false;
  const replies = new Map<string, OpenMeteoHourlyReply>();
  await Promise.all(
    [...points].map(async ([key, point]) => {
      try {
        replies.set(key, await fetchForecast(point, client));
      } catch (err) {
        failed = true;
        // Expected now and then, so a warning, not an error line.
        console.warn("Open-Meteo forecast failed:", err instanceof Error ? err.message : "unknown");
      }
    }),
  );

  return {
    failed,
    listings: listings.map((listing) => {
      if (listing.start === null || !needsForecast(listing, client.now)) return listing;
      const point = weatherPoint(listing);
      const reply = replies.get(`${point.lat},${point.lng}`);
      const forecast = reply ? forecastAt(reply, listing.start) : null;
      return forecast ? { ...listing, forecast } : listing;
    }),
  };
}
