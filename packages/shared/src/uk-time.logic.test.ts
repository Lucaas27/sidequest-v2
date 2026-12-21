import { describe, expect, it } from "vitest";
import { UkDateTime } from "./listing.ts";
import { toUkDateTime, ukDateTimeFromWallClock } from "./uk-time.logic.ts";

describe("ukDateTimeFromWallClock", () => {
  it("gives winter times the GMT offset", () => {
    expect(ukDateTimeFromWallClock("2026-12-26T19:00:00")).toBe("2026-12-26T19:00:00+00:00");
  });

  it("gives summer times the BST offset and keeps the clock time", () => {
    expect(ukDateTimeFromWallClock("2027-06-05T12:30:00")).toBe("2027-06-05T12:30:00+01:00");
  });

  it("ignores a wrong offset on the text and reads the clock time as UK time", () => {
    // Skiddle writes +00:00 on every time, even in summer, but the clock time is UK local time.
    expect(ukDateTimeFromWallClock("2027-06-05T12:30:00+00:00")).toBe("2027-06-05T12:30:00+01:00");
  });

  it("switches on the right side of the clock change", () => {
    // Clocks go forward at 01:00 GMT on Sunday 28 March 2027 and back at 02:00 BST on Sunday 31 October 2027.
    expect(ukDateTimeFromWallClock("2027-03-28T00:30")).toBe("2027-03-28T00:30:00+00:00");
    expect(ukDateTimeFromWallClock("2027-03-28T03:00")).toBe("2027-03-28T03:00:00+01:00");
    expect(ukDateTimeFromWallClock("2027-10-31T00:30")).toBe("2027-10-31T00:30:00+01:00");
    expect(ukDateTimeFromWallClock("2027-10-31T03:00")).toBe("2027-10-31T03:00:00+00:00");
  });

  it("gives null for text that is not a date and time", () => {
    for (const text of ["", "soon", "2027-06-05", "2027-13-05T12:00:00", "2027-02-30T12:00"]) {
      expect(ukDateTimeFromWallClock(text)).toBeNull();
    }
  });
});

describe("toUkDateTime", () => {
  it("writes a moment in UK time with the right offset", () => {
    expect(toUkDateTime(new Date("2026-12-21T18:05:09Z"))).toBe("2026-12-21T18:05:09+00:00");
    expect(toUkDateTime(new Date("2027-07-01T23:30:00Z"))).toBe("2027-07-02T00:30:00+01:00");
    expect(UkDateTime.parse(toUkDateTime(new Date("2027-07-01T23:30:00Z")))).toBeTruthy();
  });
});
