import { z } from "zod";
import { defaultFilters, Filters } from "./filters.ts";
import { Mood } from "./listing.ts";

// Everything a person picks on the phone, kept on the phone with no account: town, filters, saved items and
// preferences. Missing fields are filled from the defaults, so an older stored copy still reads.
export const PhoneState = z.object({
  townSlug: z.string().min(1).default("leeds"),
  // True once the person picks a town. Until then, real listings follow the phone (or London), not townSlug.
  townPicked: z.boolean().default(false),
  useLocation: z.boolean().default(false),
  filters: Filters.default(() => ({ ...defaultFilters, moods: [] })),
  savedIds: z
    .array(z.string().min(1))
    .refine((ids) => new Set(ids).size === ids.length, "saved ids must not repeat")
    .default(() => []),
  // Hours before the start that the reminder for a saved item goes off.
  reminderHours: z.number().int().min(0).max(168).default(2),
  // Moods picked in the quiz or Profile as the person's usual ones.
  moods: z
    .array(Mood)
    .refine((m) => new Set(m).size === m.length, "moods must not repeat")
    .default(() => []),
  familyFirst: z.boolean().default(false),
  // Not used any more: the weekly email choice is kept on the server (see weekly-email.ts). It stays so older phones still
  // sync.
  weeklyEmail: z.boolean().default(true),
  // Listing details opened on one UK day ('YYYY-MM-DD'), for the free picks count.
  openedToday: z
    .object({
      date: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .nullable(),
      ids: z.array(z.string().min(1)),
    })
    .default(() => ({ date: null, ids: [] })),
});
export type PhoneState = z.infer<typeof PhoneState>;

export function defaultPhoneState(): PhoneState {
  return PhoneState.parse({});
}
