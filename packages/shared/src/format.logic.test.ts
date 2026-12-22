import { describe, expect, it } from "vitest";
import {
  bookingFeeText,
  datedWhenText,
  distanceText,
  labelText,
  placeText,
  priceText,
  sourceName,
  walkMinutes,
  whenText,
} from "./format.logic.ts";
import { sampleListings, sampleNow } from "./sample-listings.ts";

// Friday 18 December 2026, 18:00 UK time.
const now = sampleNow;
const once = (start: string | null, end: string | null = null) => ({ start, end, recurring: null });

describe("whenText", () => {
  it("reads 'Today, 19:30' for a listing at 19:30 tonight", () => {
    expect(whenText(once("2026-12-18T19:30:00+00:00"), now)).toBe("Today, 19:30");
  });

  it("reads 'Today, until 22:00' for something already on that ends tonight", () => {
    expect(whenText(once("2026-12-18T10:00:00+00:00", "2026-12-18T22:00:00+00:00"), now)).toBe("Today, until 22:00");
  });

  it("keeps the start time for a shorter event already on, as the Explore mockup does", () => {
    // Christmas Night Market, 17:00 to 21:00, seen at 18:00: the mockup reads "Today, 17:00".
    expect(whenText(once("2026-12-18T17:00:00+00:00", "2026-12-18T21:00:00+00:00"), now)).toBe("Today, 17:00");
    // Winter print fair starting right now: "Today, 18:00".
    expect(whenText(once("2026-12-18T18:00:00+00:00", "2026-12-18T21:00:00+00:00"), now)).toBe("Today, 18:00");
  });

  it("uses 'until' for something on now that began on an earlier day", () => {
    expect(whenText(once("2026-12-18T22:00:00+00:00", "2026-12-19T03:00:00+00:00"), "2026-12-19T00:30:00+00:00")).toBe(
      "Today, until 03:00",
    );
  });

  it("still gives the start time when it has not started yet, even with an end time", () => {
    expect(whenText(once("2026-12-18T19:30:00+00:00", "2026-12-18T21:00:00+00:00"), now)).toBe("Today, 19:30");
  });

  it("names the day it ends when something on now runs past tonight", () => {
    expect(whenText(once("2026-12-18T10:00:00+00:00", "2026-12-19T03:00:00+00:00"), now)).toBe("Until tomorrow, 03:00");
    expect(whenText(once("2026-12-17T10:00:00+00:00", "2026-12-20T17:00:00+00:00"), now)).toBe(
      "Until Sun 20 Dec, 17:00",
    );
  });

  it("reads 'Tomorrow, 14:00' for tomorrow afternoon", () => {
    expect(whenText(once("2026-12-19T14:00:00+00:00"), now)).toBe("Tomorrow, 14:00");
  });

  it("gives the short date from the day after tomorrow on", () => {
    expect(whenText(once("2026-12-20T11:00:00+00:00"), now)).toBe("Sun 20 Dec, 11:00");
    expect(whenText(once("2027-01-02T09:05:00+00:00"), now)).toBe("Sat 2 Jan, 09:05");
  });

  it("reads 'Sat 19 Dec, 11:00' when 'now' is two days earlier", () => {
    expect(whenText(once("2026-12-19T11:00:00+00:00"), "2026-12-17T12:00:00+00:00")).toBe("Sat 19 Dec, 11:00");
  });

  it("reads 'Every Tuesday, 20:00' for a weekly listing", () => {
    expect(
      whenText(
        { start: "2026-12-22T20:00:00+00:00", end: null, recurring: { every: "week", day: "tue", time: "20:00" } },
        now,
      ),
    ).toBe("Every Tuesday, 20:00");
  });

  it("gives null when the date is not confirmed", () => {
    expect(whenText(once(null), now)).toBeNull();
  });

  it("takes 'now' as a Date too", () => {
    expect(whenText(once("2026-12-18T19:30:00+00:00"), new Date(sampleNow))).toBe("Today, 19:30");
  });

  it("shows summer times in UK summer time", () => {
    expect(whenText(once("2026-07-01T19:30:00+01:00"), "2026-07-01T09:00:00+01:00")).toBe("Today, 19:30");
  });

  it("uses the UK day, not the UTC day, just after midnight in summer", () => {
    // 23:30 BST on Saturday 24 October is still Saturday in the UK; 00:30 BST is Sunday, though it is 23:30 UTC Saturday.
    expect(whenText(once("2026-10-25T00:30:00+01:00"), "2026-10-24T23:00:00+01:00")).toBe("Tomorrow, 00:30");
  });

  it("counts days correctly across the October clock change", () => {
    // Clocks go back at 02:00 BST on Sunday 25 October 2026.
    expect(whenText(once("2026-10-25T19:30:00+00:00"), "2026-10-24T22:30:00+01:00")).toBe("Tomorrow, 19:30");
    expect(whenText(once("2026-10-25T01:30:00+00:00"), "2026-10-25T00:30:00+01:00")).toBe("Today, 01:30");
  });

  it("counts days correctly across the March clock change", () => {
    // Clocks go forward at 01:00 GMT on Sunday 29 March 2026.
    expect(whenText(once("2026-03-29T12:00:00+01:00"), "2026-03-28T18:00:00+00:00")).toBe("Tomorrow, 12:00");
    expect(whenText(once("2026-03-30T00:15:00+01:00"), "2026-03-28T23:45:00+00:00")).toBe("Mon 30 Mar, 00:15");
  });

  it("gives every sample listing a time or null for undated ones", () => {
    for (const l of sampleListings()) {
      const text = whenText(l, now);
      if (l.start === null) expect(text).toBeNull();
      else expect(text).toMatch(/^(Today|Tomorrow|Until|Every|Mon|Tue|Wed|Thu|Fri|Sat|Sun)/);
    }
  });
});

describe("datedWhenText", () => {
  it("gives the day and date on the day itself", () => {
    expect(datedWhenText(once("2026-12-18T19:30:00+00:00"), now)).toBe("Fri 18 Dec, 19:30");
    // A shorter event already on keeps its start time, by the same rule as whenText.
    expect(datedWhenText(once("2026-12-18T17:00:00+00:00", "2026-12-18T21:00:00+00:00"), now)).toBe(
      "Fri 18 Dec, 17:00",
    );
  });

  it("gives the day and date on the day before", () => {
    expect(datedWhenText(once("2026-12-18T19:30:00+00:00"), "2026-12-17T08:00:00+00:00")).toBe("Fri 18 Dec, 19:30");
  });

  it("names the day a long opening ends while it is on, and its start before that", () => {
    const rink = once("2026-12-18T10:00:00+00:00", "2026-12-18T22:00:00+00:00");
    expect(datedWhenText(rink, now)).toBe("Until Fri 18 Dec, 22:00");
    expect(datedWhenText(rink, "2026-12-18T09:00:00+00:00")).toBe("Fri 18 Dec, 10:00");
  });

  it("names the day an event of several days ends once it has begun", () => {
    const fair = once("2026-12-17T10:00:00+00:00", "2026-12-20T17:00:00+00:00");
    expect(datedWhenText(fair, now)).toBe("Until Sun 20 Dec, 17:00");
    expect(datedWhenText(fair, "2026-12-19T12:00:00+00:00")).toBe("Until Sun 20 Dec, 17:00");
    expect(datedWhenText(fair, "2026-12-20T12:00:00+00:00")).toBe("Until Sun 20 Dec, 17:00");
  });

  it("uses the UK day and time across both clock changes", () => {
    // Clocks go back at 02:00 BST on Sunday 25 October 2026.
    expect(datedWhenText(once("2026-10-25T00:30:00+01:00"), "2026-10-24T23:00:00+01:00")).toBe("Sun 25 Oct, 00:30");
    expect(datedWhenText(once("2026-10-25T19:30:00+00:00"), "2026-10-24T22:30:00+01:00")).toBe("Sun 25 Oct, 19:30");
    expect(
      datedWhenText(once("2026-10-23T10:00:00+01:00", "2026-10-25T17:00:00+00:00"), "2026-10-24T12:00:00+01:00"),
    ).toBe("Until Sun 25 Oct, 17:00");
    // Clocks go forward at 01:00 GMT on Sunday 29 March 2026.
    expect(datedWhenText(once("2026-03-29T12:00:00+01:00"), "2026-03-28T18:00:00+00:00")).toBe("Sun 29 Mar, 12:00");
  });

  it("reads 'Every Friday, 20:00' for a weekly listing", () => {
    const weekly = { every: "week", day: "fri", time: "20:00" } as const;
    expect(datedWhenText({ start: "2026-12-18T20:00:00+00:00", end: null, recurring: weekly }, now)).toBe(
      "Every Friday, 20:00",
    );
  });

  it("gives null when the date is not confirmed", () => {
    expect(datedWhenText(once(null), now)).toBeNull();
  });
});

describe("priceText", () => {
  const price = (priceGBP: number, priceFrom = false, priceNote: string | null = null) => ({
    priceGBP,
    priceFrom,
    priceNote,
  });

  it("reads 'Free' for a free listing", () => {
    expect(priceText(price(0))).toBe("Free");
    expect(priceText(price(0, false, "per adult"))).toBe("Free");
  });

  it("reads 'Free entry' when the note says so", () => {
    expect(priceText(price(0, false, "Free entry"))).toBe("Free entry");
  });

  it("reads '£14' for a fixed price and 'From £12' for a minimum", () => {
    expect(priceText(price(14, false, "per adult"))).toBe("£14");
    expect(priceText(price(12, true))).toBe("From £12");
  });

  it("shows pence when there are any", () => {
    expect(priceText(price(5.5))).toBe("£5.50");
    expect(priceText(price(7.25, true))).toBe("From £7.25");
  });
});

describe("distanceText", () => {
  it("reads '1.2 km' with one decimal", () => {
    expect(distanceText(1.2)).toBe("1.2 km");
    expect(distanceText(6)).toBe("6.0 km");
    expect(distanceText(0.44)).toBe("0.4 km");
  });

  it("says 'about' when the place is only a stop on the tour", () => {
    expect(distanceText(1.2, { approxPlace: true })).toBe("about 1.2 km");
    expect(distanceText(1.2, { approxPlace: false })).toBe("1.2 km");
    expect(distanceText(1.2, {})).toBe("1.2 km");
  });
});

describe("walkMinutes", () => {
  it("gives 15 minutes for 1.2 km, as on the Details mockup", () => {
    expect(walkMinutes(1.2)).toBe(15);
  });

  it("walks at 5 km an hour, rounding up to a whole minute", () => {
    expect(walkMinutes(1)).toBe(12);
    expect(walkMinutes(0.4)).toBe(5);
    expect(walkMinutes(2.5)).toBe(30);
  });

  it("is never less than one minute", () => {
    expect(walkMinutes(0)).toBe(1);
    expect(walkMinutes(0.01)).toBe(1);
  });
});

describe("labelText", () => {
  it("names each label the way the mockups do", () => {
    expect(labelText("free")).toBe("Free");
    expect(labelText("family")).toBe("Family");
    expect(labelText("accessible")).toBe("Accessible / relaxed");
    expect(labelText("adultsOnly")).toBe("Adults only");
  });
});

describe("placeText", () => {
  const place = { venue: "Leeds Minster", area: "City centre", meetingPoint: null };

  it("reads the venue and its area, or where people meet", () => {
    expect(placeText(place)).toBe("Leeds Minster, City centre");
    expect(placeText({ ...place, meetingPoint: "Meets outside Leeds Minster" })).toBe("Meets outside Leeds Minster");
  });

  it("says where to find the meeting point of a tour placed at one of its stops", () => {
    expect(placeText({ ...place, meetingPoint: "Visits City Square", approxPlace: true })).toBe(
      "Visits City Square. The meeting point is on the booking page.",
    );
  });
});

describe("the provider's name and the fee note", () => {
  it("names the provider people book with", () => {
    expect(sourceName("skiddle")).toBe("Skiddle");
    expect(sourceName("viator")).toBe("Viator");
    expect(bookingFeeText("viator")).toBe(
      "Booking opens Viator’s site. Sidequest may earn a small fee if you book. Your price stays the same.",
    );
  });
});
