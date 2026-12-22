import { type AccountState, defaultPhoneState, type KeptSync, mergeAccountState, type PhoneState } from "@app/shared";

// Where the phone keeps what it remembers between syncs.
export const keptSyncKey = "sidequest.accountSync.v1";

const never = new Date(0).toISOString();

type Synced = PhoneState | AccountState;

// The choices that follow a person, as text to compare. Saved things, location and today's count are not in it.
export function choicesKey(state: Synced): string {
  const { townSlug, townPicked, filters, moods, familyFirst, reminderHours, weeklyEmail } = state;
  return JSON.stringify([townSlug, townPicked, filters, moods, familyFirst, reminderHours, weeklyEmail]);
}

// Everything that follows a person, as text to compare. Another order of saved things is the same.
export function syncKey(state: Synced): string {
  return `${JSON.stringify([...state.savedIds].sort())}${choicesKey(state)}`;
}

export function neverSynced(): KeptSync {
  return { choices: choicesKey(defaultPhoneState()), changedAt: never, email: null, accountSavedIds: [] };
}

// Notes when a choice changed. A change always counts as later than the last one known, even from another phone
// whose clock runs ahead.
export function noteChoices(kept: KeptSync, state: PhoneState, now: Date | string): KeptSync {
  const choices = choicesKey(state);
  if (choices === kept.choices) return kept;
  const at = Math.max(new Date(now).getTime(), Date.parse(kept.changedAt) + 1);
  return { ...kept, choices, changedAt: new Date(at).toISOString() };
}

// Joins the phone's copy with the account's. `before` is what the account held the last time this phone saw it:
// anything in it that one side no longer has was removed there, so it goes from both. Everything else is kept.
export function joinAccount(phone: AccountState, account: AccountState, before: readonly string[]): AccountState {
  const without = (side: AccountState, other: AccountState): AccountState => {
    const kept = (id: string) => !before.includes(id) || other.savedIds.includes(id);
    return { ...side, savedIds: side.savedIds.filter(kept), saved: side.saved.filter((l) => kept(l.id)) };
  };
  return mergeAccountState(without(phone, account), without(account, phone));
}

// Whether the joined copy holds something the account does not have yet.
export function needsSending(joined: AccountState, account: AccountState): boolean {
  const key = (s: AccountState) => [syncKey(s), s.updatedAt, s.saved.map((l) => l.id).sort()].join("|");
  return key(joined) !== key(account);
}
