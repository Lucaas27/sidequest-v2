import { type Listing, OpenMeteoHourlyReply, sampleListings } from "@app/shared";
import { describe, expect, it } from "vitest";
import recorded from "./fixtures/open-meteo-forecast.json";
import { forecastAt, needsForecast, weatherPoint } from "./weather.logic.ts";

// open-meteo-forecast.json is a real hourly forecast for Leeds (53.8, -1.5), recorded on 2026-12-21 in UK time.
const reply = OpenMeteoHourlyReply.parse(recorded);
const now = new Date("2026-12-21T18:00:00Z");

function listing(changes: Partial<Listing>): Listing {
  const base = sampleListings()[0];
  if (!base) throw new Error("no sample listing");
  return { ...base, forecast: undefined, recurring: null, dateConfirmed: true, end: null, ...changes };
}

describe("needsForecast", () => {
  it("wants a forecast for an outdoor listing starting in the next 7 days", () => {
    expect(needsForecast(listing({ outdoor: true, start: "2026-12-22T14:00:00+00:00" }), now)).toBe(true);
    expect(needsForecast(listing({ outdoor: true, start: "2026-12-28T17:00:00+00:00" }), now)).toBe(true);
  });

  it("wants none for indoor, undated, past or far-off listings", () => {
    expect(needsForecast(listing({ outdoor: false, start: "2026-12-22T14:00:00+00:00" }), now)).toBe(false);
    expect(needsForecast(listing({ outdoor: true, start: null, dateConfirmed: false }), now)).toBe(false);
    expect(needsForecast(listing({ outdoor: true, start: "2026-12-20T14:00:00+00:00" }), now)).toBe(false);
    expect(needsForecast(listing({ outdoor: true, start: "2026-12-28T18:00:01+00:00" }), now)).toBe(false);
  });
});

describe("weatherPoint", () => {
  it("rounds to one decimal, so nearby listings share one forecast", () => {
    expect(weatherPoint({ lat: 53.7997, lng: -1.5492 })).toEqual({ lat: 53.8, lng: -1.5 });
    expect(weatherPoint({ lat: 53.8312, lng: -1.5381 })).toEqual({ lat: 53.8, lng: -1.5 });
  });
});

describe("forecastAt", () => {
  it("gives the temperature and plain words for the listing's start hour", () => {
    expect(forecastAt(reply, "2026-12-22T14:30:00+00:00")).toEqual({ tempC: 6.9, summary: "Mostly clear" });
  });

  it("gives nothing for an hour outside the forecast or with missing values", () => {
    expect(forecastAt(reply, "2027-01-05T14:00:00+00:00")).toBeNull();
    const temperature_2m = reply.hourly.temperature_2m.map(() => null);
    expect(
      forecastAt({ ...reply, hourly: { ...reply.hourly, temperature_2m } }, "2026-12-22T14:00:00+00:00"),
    ).toBeNull();
    const weather_code = reply.hourly.weather_code.map(() => 4);
    expect(forecastAt({ ...reply, hourly: { ...reply.hourly, weather_code } }, "2026-12-22T14:00:00+00:00")).toBeNull();
  });
});
