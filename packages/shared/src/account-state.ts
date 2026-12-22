import { z } from "zod";
import { Filters } from "./filters.ts";
import { Listing, Mood } from "./listing.ts";
import type { PhoneState } from "./phone-state.ts";

// The most saved listing copies kept on the server for one person.
export const maxSavedCopies = 200;

const unique = <T>(items: readonly T[]) => new Set(items).size === items.length;

// The copy of a signed-in person's saved things and choices kept on the server, so another phone can pick it up.
// The location choice and today's count of opened details stay on each phone.
export const AccountState = z.object({
  savedIds: z.array(z.string().min(1)).refine(unique, "saved ids must not repeat"),
  // Copies of the saved listings, so another phone can show them before its own results hold them.
  saved: z.array(Listing).max(maxSavedCopies),
  townSlug: z.string().min(1),
  townPicked: z.boolean(),
  filters: Filters,
  moods: z.array(Mood).refine(unique, "moods must not repeat"),
  familyFirst: z.boolean(),
  reminderHours: z.number().int().min(0).max(168),
  weeklyEmail: z.boolean(),
  // When these choices last changed, to pick the newer side on merge.
  updatedAt: z.iso.datetime(),
});
export type AccountState = z.infer<typeof AccountState>;

// The saved copies in saved order, one per saved id, at most maxSavedCopies (the newest saves).
export function savedCopiesFor(savedIds: readonly string[], copies: readonly Listing[]): Listing[] {
  const byId = new Map<string, Listing>();
  for (const copy of copies) if (!byId.has(copy.id)) byId.set(copy.id, copy);
  const inOrder = savedIds.flatMap((id) => {
    const copy = byId.get(id);
    return copy ? [copy] : [];
  });
  return inOrder.slice(-maxSavedCopies);
}

// The server copy of what the phone holds now. saved holds the phone's kept copies of saved listings.
export function accountStateFromPhone(state: PhoneState, saved: readonly Listing[], now: Date | string): AccountState {
  return {
    savedIds: [...state.savedIds],
    saved: savedCopiesFor(state.savedIds, saved),
    townSlug: state.townSlug,
    townPicked: state.townPicked,
    filters: state.filters,
    moods: [...state.moods],
    familyFirst: state.familyFirst,
    reminderHours: state.reminderHours,
    weeklyEmail: state.weeklyEmail,
    updatedAt: new Date(now).toISOString(),
  };
}

// What the phone remembers between syncs with the account, so it can tell a new save from a removed one and which
// side's choices are newer.
export const KeptSync = z.object({
  // The choices (not the saved things) as last seen, to notice a change.
  choices: z.string(),
  // When they last changed; the start of 1970 when they never have.
  changedAt: z.iso.datetime(),
  // The account last synced with, and the saved ids it held then.
  email: z.email().nullable(),
  accountSavedIds: z.array(z.string().min(1)),
});
export type KeptSync = z.infer<typeof KeptSync>;
