import { z } from "zod";
import { Listing } from "./listing.ts";

// PUT /account/weekly-email on the API: whether the signed-in person wants the weekly email, and for which town.
export const WeeklyEmailChoice = z.object({ on: z.boolean(), townSlug: z.string().min(1) });
export type WeeklyEmailChoice = z.infer<typeof WeeklyEmailChoice>;

// What GET and PUT /account/weekly-email answer. It is off until the person turns it on.
export const WeeklyEmailReply = z.object({ on: z.boolean() });
export type WeeklyEmailReply = z.infer<typeof WeeklyEmailReply>;

// One town's picks for one week's email, kept by the server. week is the Thursday they are for.
// picks is null until they are made at madeAt, and empty when nothing is on.
// triedAt is when the server last worked on this town, and tries counts the times that failed.
export const WeeklyPicks = z
  .object({
    week: z.iso.date(),
    townSlug: z.string().min(1),
    picks: z.array(Listing).nullable(),
    madeAt: z.iso.datetime().nullable(),
    triedAt: z.iso.datetime().nullable(),
    tries: z.number().int().nonnegative(),
  })
  .refine((town) => (town.picks === null) === (town.madeAt === null), "picks and madeAt come together");
export type WeeklyPicks = z.infer<typeof WeeklyPicks>;

// The link in an email that turns the weekly email off, no signing in needed. origin is the API's own address.
export function unsubscribeUrl(origin: string, token: string): string {
  return `${origin}/weekly-email/unsubscribe?${new URLSearchParams({ token })}`;
}
