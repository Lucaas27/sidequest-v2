import { describe, expect, it } from "vitest";
import { OpenMeteoHourlyReply } from "./weather.ts";

const reply = {
  latitude: 53.8,
  longitude: -1.5,
  timezone: "Europe/London",
  hourly: { time: ["2026-12-22T14:00", "2026-12-22T15:00"], temperature_2m: [6.9, 6.5], weather_code: [1, 61] },
};

describe("OpenMeteoHourlyReply", () => {
  it("reads an hourly reply and keeps fields it does not know", () => {
    const parsed = OpenMeteoHourlyReply.parse({ ...reply, elevation: 49 });
    expect(parsed.hourly.time).toHaveLength(2);
    expect(parsed).toMatchObject({ elevation: 49 });
  });

  it("allows missing hours as null", () => {
    const hourly = { ...reply.hourly, temperature_2m: [null, 6.5], weather_code: [1, null] };
    expect(OpenMeteoHourlyReply.safeParse({ ...reply, hourly }).success).toBe(true);
  });

  it("refuses a reply without hourly temperatures and codes", () => {
    expect(OpenMeteoHourlyReply.safeParse({ ...reply, hourly: { time: reply.hourly.time } }).success).toBe(false);
    expect(OpenMeteoHourlyReply.safeParse({ error: true, reason: "Bad latitude" }).success).toBe(false);
  });
});
