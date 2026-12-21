import { z } from "zod";

// The parts of Open-Meteo's forecast reply (GET /v1/forecast with hourly=temperature_2m,weather_code) that we use.
// With timezone=Europe/London, hourly.time holds UK clock times such as "2026-12-22T14:00".
// Unknown fields are kept, so a new field never breaks the check.

const HourValue = z.number().nullable();

export const OpenMeteoHourlyReply = z.looseObject({
  latitude: z.number(),
  longitude: z.number(),
  timezone: z.string().optional(),
  hourly: z.looseObject({
    time: z.array(z.string()),
    temperature_2m: z.array(HourValue),
    weather_code: z.array(HourValue),
  }),
});
export type OpenMeteoHourlyReply = z.infer<typeof OpenMeteoHourlyReply>;
