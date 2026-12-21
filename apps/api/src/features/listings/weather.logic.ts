import { type Forecast, type LatLng, type Listing, type OpenMeteoHourlyReply, weatherSummary } from "@app/shared";

// Which listings get a forecast, and what the forecast says at their start hour.

const forecastDays = 7;
const dayMs = 24 * 60 * 60 * 1000;

// Outdoor listings with a start from now to 7 days ahead. Started, undated and indoor listings get none.
export function needsForecast(listing: Listing, now: Date): boolean {
  if (!listing.outdoor || listing.start === null) return false;
  const ahead = Date.parse(listing.start) - now.getTime();
  return ahead >= 0 && ahead <= forecastDays * dayMs;
}

// One decimal (about 10 km) so listings near each other share one forecast call.
export function weatherPoint(point: LatLng): LatLng {
  return { lat: Math.round(point.lat * 10) / 10, lng: Math.round(point.lng * 10) / 10 };
}

// The forecast for the hour a listing starts. Open-Meteo's hours are UK clock times ("2026-12-22T14:00"),
// the same clock as the listing's start, so the first 13 characters pick the hour.
export function forecastAt(reply: OpenMeteoHourlyReply, start: string): Forecast | null {
  const i = reply.hourly.time.indexOf(`${start.slice(0, 13)}:00`);
  if (i < 0) return null;
  const tempC = reply.hourly.temperature_2m[i];
  const code = reply.hourly.weather_code[i];
  if (tempC == null || code == null) return null;
  const summary = weatherSummary(code);
  return summary ? { tempC, summary } : null;
}
