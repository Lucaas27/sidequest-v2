import { type Listing, sampleListings, sampleNow } from "@app/shared";
import { dayLine, detailsStatus, detailsView, durationText, findListing, timeLine } from "./details.logic";

const listings = sampleListings();
const lantern = findListing(listings, "lds-ghosts-lantern-walk") as Listing;
// A point 1.2 km south of the meeting point, so the walk is 15 minutes as on the mockup.
const nearby = { lat: lantern.lat - 0.0108, lng: lantern.lng };

function listing(change: Partial<Listing>): Listing {
  return { ...lantern, ...change };
}

test("finds a listing by id, or null for an unknown id", () => {
  expect(findListing(listings, "lds-ghosts-lantern-walk")?.title).toBe("Ghosts of Old Leeds lantern walk");
  expect(findListing(listings, "no-such-listing")).toBeNull();
});

test("the lantern walk reads as on the approved mockup", () => {
  const view = detailsView(lantern, sampleNow, nearby);
  expect(view.labels).toEqual([{ text: "Adults only" }, { text: "Outdoors" }]);
  expect(view.title).toBe("Ghosts of Old Leeds lantern walk");
  expect(view.photo).toBe(lantern.photo);
  expect(view.fromLine).toBe("From: Viator");
  expect(view.dayLine).toBe("Tonight, Fri 18 December");
  expect(view.timeLine).toBe("19:30 to 21:00 · about 90 minutes");
  expect(view.priceLine).toBe("£14 per adult");
  expect(view.ages).toBe("Ages 16 and over");
  expect(view.place).toBe("Meets outside Leeds Minster");
  expect(view.distance).toBe("1.2 km");
  expect(view.walk).toBe("15 minutes on foot");
  expect(view.weather).toEqual({ temp: "6°C", summary: "At 19:30: dry, light wind. Wrap up warm." });
  expect(view.feeNote).toBe(
    "Booking opens Viator’s site. Sidequest may earn a small fee if you book. Your price stays the same.",
  );
  expect(view.bookLabel).toBe("Book on Viator");
  expect(view.barPrice).toBe("£14");
  expect(view.barNote).toBe("per adult");
  expect(view.bookUrl).toBe(lantern.bookUrl);
});

test("an indoor listing has no weather and no Outdoors label, even with a forecast", () => {
  const indoor = listing({ outdoor: false, labels: [] });
  const view = detailsView(indoor, sampleNow, nearby);
  expect(view.weather).toBeNull();
  expect(view.labels).toEqual([]);
});

test("Skiddle listings name Skiddle; free listings get the free tone and no price note", () => {
  const free = listing({ source: "skiddle", priceGBP: 0, priceNote: "Free entry", labels: ["free", "family"] });
  const view = detailsView(free, sampleNow, nearby);
  expect(view.fromLine).toBe("From: Skiddle");
  expect(view.bookLabel).toBe("Book on Skiddle");
  expect(view.feeNote).toMatch(/^Booking opens Skiddle’s site\./);
  expect(view.labels.slice(0, 2)).toEqual([{ text: "Free", tone: "free" }, { text: "Family" }]);
  expect(view.priceLine).toBe("Free entry");
  expect(view.barPrice).toBe("Free entry");
  expect(view.barNote).toBeNull();
});

test("a listing with no meeting point is placed at its venue and area", () => {
  const view = detailsView(listing({ meetingPoint: null }), sampleNow, nearby);
  expect(view.place).toBe("Leeds Minster, City centre");
});

test("walking time is left out when it would take more than an hour", () => {
  const london = { lat: 51.5072, lng: -0.1276 };
  const view = detailsView(lantern, sampleNow, london);
  expect(view.distance).toMatch(/^2\d\d\.\d km$/);
  expect(view.walk).toBeNull();
});

test("day line: tonight, today, tomorrow, later days, weekly and undated", () => {
  const at = (start: string) => listing({ start, end: null });
  expect(dayLine(at("2026-12-18T19:30:00+00:00"), sampleNow)).toBe("Tonight, Fri 18 December");
  expect(dayLine(at("2026-12-18T17:00:00+00:00"), "2026-12-18T09:00:00+00:00")).toBe("Tonight, Fri 18 December");
  expect(dayLine(at("2026-12-18T11:00:00+00:00"), "2026-12-18T09:00:00+00:00")).toBe("Today, Fri 18 December");
  expect(dayLine(at("2026-12-19T11:00:00+00:00"), sampleNow)).toBe("Tomorrow, Sat 19 December");
  expect(dayLine(at("2026-12-22T11:00:00+00:00"), sampleNow)).toBe("Tue 22 December");
  expect(dayLine(listing({ recurring: { every: "week", day: "tue", time: "20:00" } }), sampleNow)).toBe(
    "Every Tuesday",
  );
  expect(dayLine(listing({ start: null, end: null, dateConfirmed: false }), sampleNow)).toBe("Date not confirmed yet");
});

test("day line: something that began on an earlier day and is still on reads 'On now'", () => {
  const ongoing = listing({ start: "2026-12-12T10:00:00+00:00", end: "2026-12-20T17:00:00+00:00" });
  expect(dayLine(ongoing, sampleNow)).toBe("On now, until Sun 20 December");
});

test("time line: start and end with length, start only, or nothing when undated", () => {
  expect(timeLine(lantern)).toBe("19:30 to 21:00 · about 90 minutes");
  expect(timeLine(listing({ end: null }))).toBe("19:30");
  expect(timeLine(listing({ start: null, end: null, dateConfirmed: false }))).toBeNull();
  // Ending on a later day still reads as clock times.
  expect(timeLine(listing({ start: "2026-12-18T22:00:00+00:00", end: "2026-12-19T03:00:00+00:00" }))).toBe(
    "22:00 to 03:00 · about 5 hours",
  );
});

test("duration: minutes under two hours, then hours to the nearest half", () => {
  expect(durationText(45)).toBe("about 45 minutes");
  expect(durationText(90)).toBe("about 90 minutes");
  expect(durationText(120)).toBe("about 2 hours");
  expect(durationText(150)).toBe("about 2½ hours");
  expect(durationText(720)).toBe("about 12 hours");
  expect(durationText(60 * 24 * 3)).toBe("about 3 days");
});

test("a tour placed at one of its stops says so, with an approximate distance and no walking time", () => {
  const view = detailsView(listing({ meetingPoint: "Visits City Square", approxPlace: true }), sampleNow, nearby);
  expect(view.place).toBe("Visits City Square. The meeting point is on the booking page.");
  expect(view.distance).toBe("about 1.2 km");
  expect(view.walk).toBeNull();
});

describe("which page to show", () => {
  const base = { id: "skiddle-1", ready: true, found: false, allowed: true, list: "ready", townAsk: null } as const;
  const ok = { skiddle: "ok", viator: "ok" } as const;

  test("waits for the phone's choices before anything else", () => {
    expect(detailsStatus({ ...base, ready: false, found: true })).toBe("loading");
  });

  test("a listing on hand is shown whatever else happened, or locked when today's picks are used up", () => {
    for (const townAsk of [null, "asking", "failed", ok] as const) {
      expect(detailsStatus({ ...base, found: true, list: "error", townAsk })).toBe("full");
      expect(detailsStatus({ ...base, found: true, allowed: false, townAsk })).toBe("locked");
    }
  });

  test("with no town to ask about, the phone's own list decides", () => {
    expect(detailsStatus({ ...base, list: "loading" })).toBe("loading");
    expect(detailsStatus({ ...base, list: "error" })).toBe("error");
    expect(detailsStatus({ ...base, list: "ready" })).toBe("empty");
  });

  test("with a town, only the ask about that town decides", () => {
    for (const list of ["loading", "error", "ready"] as const) {
      expect(detailsStatus({ ...base, list, townAsk: "asking" })).toBe("loading");
      expect(detailsStatus({ ...base, list, townAsk: "failed" })).toBe("error");
      expect(detailsStatus({ ...base, list, townAsk: ok })).toBe("empty");
    }
  });

  test("a missing listing is an error only when its own source failed", () => {
    const skiddleFailed = { skiddle: "failed", viator: "ok" } as const;
    expect(detailsStatus({ ...base, townAsk: skiddleFailed })).toBe("error");
    expect(detailsStatus({ ...base, id: "viator-1", townAsk: skiddleFailed })).toBe("empty");
    expect(detailsStatus({ ...base, id: "viator-1", townAsk: { skiddle: "ok", viator: "failed" } })).toBe("error");
    expect(detailsStatus({ ...base, townAsk: { skiddle: "off", viator: "failed" } })).toBe("empty");
  });
});
