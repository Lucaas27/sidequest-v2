import { describe, expect, it } from "vitest";
import { AccountState, accountStateFromPhone, maxSavedCopies } from "./account-state.ts";
import { defaultPhoneState } from "./phone-state.ts";
import { sampleListings, sampleNow } from "./sample-listings.ts";

const listings = sampleListings();

describe("AccountState", () => {
  it("is made from the phone's choices and the saved copies, without the location choice or today's count", () => {
    const [a, b, c] = listings;
    if (!a || !b || !c) throw new Error("sample data too small");
    const phone = {
      ...defaultPhoneState(),
      townSlug: "york",
      townPicked: true,
      useLocation: true,
      savedIds: [b.id, a.id],
      reminderHours: 4,
      moods: ["lively" as const],
      familyFirst: true,
      weeklyEmail: false,
      openedToday: { date: "2026-12-18", ids: [c.id] },
    };
    const state = accountStateFromPhone(phone, [a, b, c], sampleNow);
    expect(AccountState.parse(state)).toEqual(state);
    expect(state).toEqual({
      savedIds: [b.id, a.id],
      saved: [b, a],
      townSlug: "york",
      townPicked: true,
      filters: phone.filters,
      moods: ["lively"],
      familyFirst: true,
      reminderHours: 4,
      weeklyEmail: false,
      updatedAt: "2026-12-18T18:00:00.000Z",
    });
  });

  it("keeps at most 200 saved copies, the newest saves", () => {
    const many = Array.from({ length: 205 }, (_, i) => ({ ...listings[0], id: `x${i}` }) as (typeof listings)[0]);
    const state = accountStateFromPhone({ ...defaultPhoneState(), savedIds: many.map((l) => l.id) }, many, sampleNow);
    expect(maxSavedCopies).toBe(200);
    expect(state.saved).toHaveLength(200);
    expect(state.saved[0]?.id).toBe("x5");
    expect(AccountState.safeParse(state).success).toBe(true);
    expect(AccountState.safeParse({ ...state, saved: many }).success).toBe(false);
  });

  it("refuses a badly shaped copy", () => {
    const good = accountStateFromPhone(defaultPhoneState(), [], sampleNow);
    for (const bad of [
      {},
      { ...good, savedIds: "a" },
      { ...good, savedIds: ["a", "a"] },
      { ...good, saved: [{ id: "a" }] },
      { ...good, reminderHours: 500 },
      { ...good, moods: ["grumpy"] },
      { ...good, updatedAt: "yesterday" },
      { ...good, townSlug: "" },
    ]) {
      expect(AccountState.safeParse(bad).success).toBe(false);
    }
  });
});
