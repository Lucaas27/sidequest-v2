import { z } from "zod";

// PUT /account/weekly-email on the API: whether the signed-in person wants the weekly email, and for which town.
export const WeeklyEmailChoice = z.object({ on: z.boolean(), townSlug: z.string().min(1) });
export type WeeklyEmailChoice = z.infer<typeof WeeklyEmailChoice>;

// What GET and PUT /account/weekly-email answer. It is off until the person turns it on.
export const WeeklyEmailReply = z.object({ on: z.boolean() });
export type WeeklyEmailReply = z.infer<typeof WeeklyEmailReply>;
