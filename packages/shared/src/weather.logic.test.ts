import { describe, expect, it } from "vitest";
import { weatherSummary } from "./weather.logic.ts";

describe("weatherSummary", () => {
  it("gives plain words for common weather codes", () => {
    expect(weatherSummary(0)).toBe("Clear sky");
    expect(weatherSummary(1)).toBe("Mostly clear");
    expect(weatherSummary(2)).toBe("Partly cloudy");
    expect(weatherSummary(3)).toBe("Cloudy");
    expect(weatherSummary(45)).toBe("Fog");
    expect(weatherSummary(51)).toBe("Light drizzle");
    expect(weatherSummary(61)).toBe("Light rain");
    expect(weatherSummary(65)).toBe("Heavy rain");
    expect(weatherSummary(71)).toBe("Light snow");
    expect(weatherSummary(80)).toBe("Light showers");
    expect(weatherSummary(95)).toBe("Thunderstorms");
  });

  it("has words for every code Open-Meteo uses", () => {
    const codes = [
      0, 1, 2, 3, 45, 48, 51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 71, 73, 75, 77, 80, 81, 82, 85, 86, 95, 96, 99,
    ];
    for (const code of codes) expect(weatherSummary(code), String(code)).toMatch(/^[A-Z][a-z ,]+$/);
  });

  it("gives null for a code it does not know", () => {
    expect(weatherSummary(4)).toBeNull();
    expect(weatherSummary(-1)).toBeNull();
    expect(weatherSummary(1.5)).toBeNull();
  });
});
