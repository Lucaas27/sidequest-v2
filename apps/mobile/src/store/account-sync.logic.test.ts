import {
  type AccountState,
  accountStateFromPhone,
  defaultPhoneState,
  type KeptSync,
  sampleListings,
} from "@app/shared";
import { choicesKey, joinAccount, needsSending, neverSynced, noteChoices, syncKey } from "./account-sync.logic";

const [a, b, c] = sampleListings();
const early = "2026-12-18T10:00:00.000Z";
const late = "2026-12-18T12:00:00.000Z";

function side(listings: (typeof a)[], over: Partial<AccountState> = {}): AccountState {
  const state = { ...defaultPhoneState(), savedIds: listings.map((l) => l.id) };
  return { ...accountStateFromPhone(state, listings, early), ...over };
}

describe("joinAccount", () => {
  test("a first join keeps what both sides saved", () => {
    const joined = joinAccount(side([a, b]), side([c]), []);
    expect(joined.savedIds).toEqual([a.id, b.id, c.id]);
    expect(joined.saved.map((l) => l.id)).toEqual([a.id, b.id, c.id]);
  });

  test("something the account held that was unsaved on this phone goes from both", () => {
    expect(joinAccount(side([a]), side([a, b]), [a.id, b.id]).savedIds).toEqual([a.id]);
  });

  test("something unsaved on another phone goes from this one too", () => {
    expect(joinAccount(side([a, b]), side([b]), [a.id, b.id]).savedIds).toEqual([b.id]);
  });

  test("a new save on each phone survives, whatever was removed", () => {
    expect(joinAccount(side([b]), side([a, c]), [a.id]).savedIds).toEqual([b.id, c.id]);
  });
});

describe("needsSending", () => {
  test("the same things in another order need no sending", () => {
    expect(needsSending(side([a, b]), side([b, a]))).toBe(false);
  });
  test("a new save, a missing copy, another choice or a later change does", () => {
    expect(needsSending(side([a, b]), side([a]))).toBe(true);
    expect(needsSending(side([a]), side([a], { saved: [] }))).toBe(true);
    expect(needsSending(side([a], { reminderHours: 4 }), side([a]))).toBe(true);
    expect(needsSending(side([a], { updatedAt: late }), side([a]))).toBe(true);
  });
});

describe("noteChoices", () => {
  const state = defaultPhoneState();

  test("a phone where nothing was ever chosen has never changed", () => {
    expect(noteChoices(neverSynced(), state, late)).toEqual(neverSynced());
  });
  test("a changed choice is noted with its time, a save is not", () => {
    const changed = { ...state, reminderHours: 4 };
    const noted = noteChoices(neverSynced(), changed, late);
    expect(noted.changedAt).toBe(late);
    expect(noted.choices).toBe(choicesKey(changed));
    expect(noteChoices(noted, { ...changed, savedIds: [a.id] }, "2026-12-19T00:00:00.000Z")).toBe(noted);
  });
  test("a change always counts as later than the one before, even when the phone's clock is behind", () => {
    const kept: KeptSync = { ...neverSynced(), changedAt: late };
    expect(Date.parse(noteChoices(kept, { ...state, weeklyEmail: false }, early).changedAt)).toBeGreaterThan(
      Date.parse(late),
    );
  });
});

test("opening a listing or turning on location is not something to send", () => {
  const state = defaultPhoneState();
  const other = { ...state, useLocation: true, openedToday: { date: "2026-12-18", ids: ["z"] } };
  expect(syncKey(other)).toBe(syncKey(state));
  expect(syncKey({ ...state, savedIds: [a.id] })).not.toBe(syncKey(state));
});
