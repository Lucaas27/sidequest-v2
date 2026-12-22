import { type AccountState, savedCopiesFor } from "./account-state.ts";
import type { PhoneState } from "./phone-state.ts";

// Joins the phone's copy with the server's. Saved things from both sides are kept (the phone's order first, each
// once, the phone's listing copy when both have one). Preferences come from the side changed last; a tie keeps the
// phone's.
export function mergeAccountState(phone: AccountState, account: AccountState): AccountState {
  const savedIds = [...phone.savedIds, ...account.savedIds.filter((id) => !phone.savedIds.includes(id))];
  const saved = savedCopiesFor(savedIds, [...phone.saved, ...account.saved]);
  const newer = Date.parse(account.updatedAt) > Date.parse(phone.updatedAt) ? account : phone;
  return {
    savedIds,
    saved,
    townSlug: newer.townSlug,
    townPicked: newer.townPicked,
    filters: newer.filters,
    moods: [...newer.moods],
    familyFirst: newer.familyFirst,
    reminderHours: newer.reminderHours,
    weeklyEmail: newer.weeklyEmail,
    updatedAt: newer.updatedAt,
  };
}

// The phone's state after taking in a merged copy. Its location choice and today's count stay as they were.
export function phoneFromAccount(phone: PhoneState, merged: AccountState): PhoneState {
  return {
    ...phone,
    savedIds: [...merged.savedIds],
    townSlug: merged.townSlug,
    townPicked: merged.townPicked,
    filters: merged.filters,
    moods: [...merged.moods],
    familyFirst: merged.familyFirst,
    reminderHours: merged.reminderHours,
    weeklyEmail: merged.weeklyEmail,
  };
}
