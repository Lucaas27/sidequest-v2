import { describe, expect, it } from "vitest";
import type { Listing } from "./listing.ts";
import { sampleListings, sampleNow } from "./sample-listings.ts";
import { reminderAt, reminderPlan, reminderText, savedGroups, startsInText } from "./saved.logic.ts";

const now = sampleNow; // Friday 18 December 2026, 18:00 UK time.
const listings = sampleListings();
const byId = (id: string) => listings.find((l) => l.id === id) as Listing;
const ids = (ls: Listing[]) => ls.map((l) => l.id);

const at = (start: string | null, end: string | null = null): Listing => ({
  ...byId("lds-cellar-room-jazz"),
  start,
  end,
  dateConfirmed: start !== null,
});

describe("savedGroups", () => {
  const saved = [
    "lds-yorkshire-dales-day-trip",
    "lds-cellar-room-jazz",
    "lds-ghosts-lantern-walk",
    "lds-relaxed-panto",
    "lds-millennium-ice-rink",
  ];

  it("groups the saved list of the mockup into Starts soon, Tonight and This weekend", () => {
    const g = savedGroups(listings, saved, now);
    expect(g.startsSoon?.id).toBe("lds-ghosts-lantern-walk");
    expect(ids(g.tonight)).toEqual(["lds-millennium-ice-rink", "lds-cellar-room-jazz"]);
    expect(ids(g.weekend)).toEqual(["lds-yorkshire-dales-day-trip", "lds-relaxed-panto"]);
    expect(g.later).toEqual([]);
    expect(g.count).toBe(5);
  });

  it("leaves out listings that are not saved", () => {
    const g = savedGroups(listings, ["lds-cellar-room-jazz"], now);
    expect(g.startsSoon).toBeNull();
    expect(ids(g.tonight)).toEqual(["lds-cellar-room-jazz"]);
    expect(g.count).toBe(1);
  });

  it("only highlights something starting within the reminder window", () => {
    // The jazz starts at 21:00, three hours away: outside 2 hours, inside 3.
    expect(savedGroups(listings, ["lds-cellar-room-jazz"], now, 2).startsSoon).toBeNull();
    expect(savedGroups(listings, ["lds-cellar-room-jazz"], now, 3).startsSoon?.id).toBe("lds-cellar-room-jazz");
  });

  it("highlights the one starting soonest and never something already on", () => {
    const g = savedGroups(
      listings,
      ["lds-cocktail-masterclass", "lds-ghosts-lantern-walk", "lds-millennium-ice-rink"],
      now,
    );
    expect(g.startsSoon?.id).toBe("lds-cocktail-masterclass");
    expect(ids(g.tonight)).toEqual(["lds-millennium-ice-rink", "lds-ghosts-lantern-walk"]);
  });

  it("puts later and undated listings under Later, undated last, and drops ended ones", () => {
    const later = { ...at("2026-12-23T19:30:00+00:00", "2026-12-23T21:00:00+00:00"), id: "later" };
    const undated = { ...at(null), id: "undated" };
    const ended = { ...at("2026-12-18T10:00:00+00:00", "2026-12-18T12:00:00+00:00"), id: "ended" };
    const g = savedGroups([undated, ended, later], ["undated", "ended", "later"], now);
    expect(ids(g.later)).toEqual(["later", "undated"]);
    expect(g.count).toBe(2);
  });

  it("is empty with nothing saved", () => {
    const g = savedGroups(listings, [], now);
    expect(g).toEqual({ count: 0, startsSoon: null, tonight: [], weekend: [], later: [] });
  });
});

describe("reminderText", () => {
  it("gives the time alone for a reminder later today", () => {
    expect(reminderText(byId("lds-cellar-room-jazz"), 2, now)).toBe("Reminder at 19:00");
  });

  it("names the day for a reminder on another day", () => {
    expect(reminderText(byId("lds-relaxed-panto"), 2, now)).toBe("Reminder Sat at 12:00");
    expect(reminderText(byId("lds-candlelit-carols"), 2, now)).toBe("Reminder Sun at 17:00");
  });

  it("moves a reminder that would wake someone up to 20:00 the evening before", () => {
    // The Dales trip leaves at 08:30 on Saturday: 06:30 is too early, so the reminder comes on Friday at 20:00,
    // which is today on the sample Friday. Seen from Thursday it names the day.
    expect(reminderText(byId("lds-yorkshire-dales-day-trip"), 2, now)).toBe("Reminder at 20:00");
    expect(reminderText(byId("lds-yorkshire-dales-day-trip"), 2, "2026-12-17T12:00:00+00:00")).toBe(
      "Reminder Fri at 20:00",
    );
    expect(reminderAt(byId("lds-yorkshire-dales-day-trip"), 2)?.toISOString()).toBe("2026-12-18T20:00:00.000Z");
  });

  it("keeps to UK clock time in summer", () => {
    expect(reminderAt(at("2027-06-12T08:30:00+01:00"), 2)?.toISOString()).toBe("2027-06-11T19:00:00.000Z");
    expect(reminderText(at("2027-06-12T21:00:00+01:00"), 2, "2027-06-12T09:00:00+01:00")).toBe("Reminder at 19:00");
  });

  it("follows the chosen number of hours", () => {
    expect(reminderText(byId("lds-cellar-room-jazz"), 1, now)).toBe("Reminder at 20:00");
    expect(reminderText(byId("lds-relaxed-panto"), 3, now)).toBe("Reminder Sat at 11:00");
  });

  it("writes the date when the reminder is a week or more away", () => {
    expect(reminderText(at("2026-12-28T19:00:00+00:00"), 2, now)).toBe("Reminder Mon 28 Dec at 17:00");
  });

  it("gives nothing for an undated listing or a reminder time already gone", () => {
    expect(reminderText(at(null), 2, now)).toBeNull();
    expect(reminderText(byId("lds-ghosts-lantern-walk"), 2, now)).toBeNull();
    expect(reminderText(byId("lds-millennium-ice-rink"), 2, now)).toBeNull();
  });

  it("works out the moment the reminder comes", () => {
    expect(reminderAt(byId("lds-cellar-room-jazz"), 2)?.toISOString()).toBe("2026-12-18T19:00:00.000Z");
    expect(reminderAt(at(null), 2)).toBeNull();
  });
});

describe("startsInText", () => {
  it("rounds to the nearest hour, or gives minutes under an hour", () => {
    expect(startsInText(byId("lds-ghosts-lantern-walk"), now)).toBe("Starts in 2 hours");
    expect(startsInText(at("2026-12-18T19:10:00+00:00"), now)).toBe("Starts in 1 hour");
    expect(startsInText(at("2026-12-18T18:45:00+00:00"), now)).toBe("Starts in 45 minutes");
    expect(startsInText(at("2026-12-18T18:01:00+00:00"), now)).toBe("Starts in 1 minute");
  });
});

describe("reminderPlan", () => {
  const leeds = { lat: 53.7997, lng: -1.5492 };

  it("plans one reminder 2 hours before a saved listing starting at 19:00", () => {
    const listing = { ...at("2026-12-18T19:00:00+00:00"), id: "starts-at-7" };
    expect(reminderPlan([listing], 2, "2026-12-18T12:00:00+00:00")).toEqual([
      { id: "starts-at-7", at: "2026-12-18T17:00:00.000Z", title: listing.title, body: "Starts at 19:00" },
    ]);
  });

  it("moves the reminder when the hours change", () => {
    const listing = at("2026-12-18T19:00:00+00:00");
    expect(reminderPlan([listing], 1, "2026-12-18T12:00:00+00:00")[0]?.at).toBe("2026-12-18T18:00:00.000Z");
  });

  it("adds the distance from a point, as on the Saved tab", () => {
    const [plan] = reminderPlan([byId("lds-cellar-room-jazz")], 2, now, leeds);
    expect(plan).toMatchObject({ id: "lds-cellar-room-jazz", at: "2026-12-18T19:00:00.000Z" });
    expect(plan?.body).toBe("Starts at 21:00 · 0.8 km");
  });

  it("reads from the moment the reminder comes: the same day, or tomorrow for one moved to the evening before", () => {
    expect(reminderPlan([byId("lds-relaxed-panto")], 2, now)[0]?.body).toBe("Starts at 14:00");
    expect(reminderPlan([byId("lds-yorkshire-dales-day-trip")], 2, now)[0]).toMatchObject({
      at: "2026-12-18T20:00:00.000Z",
      body: "Starts tomorrow at 08:30",
    });
  });

  it("plans nothing for an undated listing or one whose reminder time has gone", () => {
    expect(reminderPlan([at(null), byId("lds-ghosts-lantern-walk"), byId("lds-millennium-ice-rink")], 2, now)).toEqual(
      [],
    );
  });

  it("lists the reminders soonest first", () => {
    const plan = reminderPlan([byId("lds-relaxed-panto"), byId("lds-cellar-room-jazz")], 2, now);
    expect(plan.map((p) => p.id)).toEqual(["lds-cellar-room-jazz", "lds-relaxed-panto"]);
  });
});
