import { describe, expect, it } from "vitest";
import { mergeAccountState, phoneFromAccount } from "./account-state.logic.ts";
import { accountStateFromPhone } from "./account-state.ts";
import { defaultPhoneState } from "./phone-state.ts";
import { sampleListings } from "./sample-listings.ts";

const [a, b, c] = sampleListings();
if (!a || !b || !c) throw new Error("sample data too small");

const earlier = "2026-12-18T10:00:00.000Z";
const later = "2026-12-18T12:00:00.000Z";

const phoneSide = (updatedAt: string) =>
  accountStateFromPhone(
    { ...defaultPhoneState(), savedIds: [a.id, b.id], townSlug: "york", townPicked: true, reminderHours: 1 },
    [a, b],
    updatedAt,
  );
const accountSide = (updatedAt: string) =>
  accountStateFromPhone(
    { ...defaultPhoneState(), savedIds: [c.id, a.id], townSlug: "bath", weeklyEmail: false, moods: ["chilled"] },
    [c, a],
    updatedAt,
  );

describe("mergeAccountState", () => {
  it("keeps saved things from both sides, the phone's order first, each once", () => {
    const merged = mergeAccountState(phoneSide(later), accountSide(earlier));
    expect(merged.savedIds).toEqual([a.id, b.id, c.id]);
    expect(merged.saved.map((l) => l.id)).toEqual([a.id, b.id, c.id]);
  });

  it("takes preferences from the phone when the phone changed last", () => {
    const merged = mergeAccountState(phoneSide(later), accountSide(earlier));
    expect(merged).toMatchObject({
      townSlug: "york",
      townPicked: true,
      reminderHours: 1,
      weeklyEmail: true,
      moods: [],
    });
    expect(merged.updatedAt).toBe(later);
  });

  it("takes preferences from the account when it changed last", () => {
    const merged = mergeAccountState(phoneSide(earlier), accountSide(later));
    expect(merged).toMatchObject({ townSlug: "bath", townPicked: false, reminderHours: 2, weeklyEmail: false });
    expect(merged.moods).toEqual(["chilled"]);
    expect(merged.savedIds).toEqual([a.id, b.id, c.id]);
    expect(merged.updatedAt).toBe(later);
  });

  it("keeps the phone's copy of a listing both sides saved", () => {
    const newer = { ...a, title: "Newer title" };
    const phone = { ...phoneSide(later), saved: [newer, b] };
    expect(mergeAccountState(phone, accountSide(earlier)).saved[0]?.title).toBe("Newer title");
  });

  it("stays within 200 saved copies", () => {
    const many = (prefix: string) => Array.from({ length: 150 }, (_, i) => ({ ...a, id: `${prefix}${i}` }));
    const phone = { ...phoneSide(later), savedIds: many("p").map((l) => l.id), saved: many("p") };
    const account = { ...accountSide(earlier), savedIds: many("q").map((l) => l.id), saved: many("q") };
    const merged = mergeAccountState(phone, account);
    expect(merged.savedIds).toHaveLength(300);
    expect(merged.saved).toHaveLength(200);
  });
});

describe("phoneFromAccount", () => {
  it("puts the merged saved things and preferences on the phone, keeping its location choice and today's count", () => {
    const phone = {
      ...defaultPhoneState(),
      useLocation: true,
      openedToday: { date: "2026-12-18", ids: ["z"] },
    };
    const merged = mergeAccountState(phoneSide(earlier), accountSide(later));
    expect(phoneFromAccount(phone, merged)).toEqual({
      ...phone,
      savedIds: merged.savedIds,
      townSlug: "bath",
      townPicked: false,
      filters: merged.filters,
      moods: ["chilled"],
      familyFirst: false,
      reminderHours: 2,
      weeklyEmail: false,
    });
  });
});
