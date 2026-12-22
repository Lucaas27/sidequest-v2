import { type Listing, matchesDay, sampleListings, type Town, ukTowns } from "@app/shared";
import { describe, expect, it } from "vitest";
import { webOrigin, weeklyPicks } from "./picks.logic.ts";

const leeds = ukTowns().find((town) => town.slug === "leeds") as Town;
// The Thursday morning before the sample weekend.
const thursday = "2026-12-17T08:00:00+00:00";
const base = sampleListings()[0] as Listing;

const listing = (id: string, start: string, more: Partial<Listing> = {}): Listing => ({
  ...base,
  id,
  title: `Title of ${id}`,
  start,
  end: null,
  ...more,
});
const fri = (id: string, time: string, more?: Partial<Listing>) => listing(id, `2026-12-18T${time}:00+00:00`, more);
const sat = (id: string, time: string, more?: Partial<Listing>) => listing(id, `2026-12-19T${time}:00+00:00`, more);
const sun = (id: string, time: string, more?: Partial<Listing>) => listing(id, `2026-12-20T${time}:00+00:00`, more);
const ids = (listings: Listing[], now = thursday) => weeklyPicks(listings, leeds, now).map((pick) => pick.id);

describe("weeklyPicks", () => {
  it("takes two a day at first, soonest first", () => {
    expect(
      ids([
        sun("sun-b", "12:00"),
        sat("sat-c", "13:00"),
        fri("fri-c", "21:00"),
        fri("fri-a", "19:00"),
        sat("sat-a", "09:00"),
        sun("sun-a", "10:00"),
        sat("sat-b", "11:00"),
        fri("fri-b", "20:00"),
        sun("sun-c", "15:00"),
      ]),
    ).toEqual(["fri-a", "fri-b", "sat-a", "sat-b", "sun-a", "sun-b"]);
  });

  it("fills spare places from a busier day, still in order of time", () => {
    expect(
      ids([
        fri("fri-a", "19:00"),
        sat("sat-a", "09:00"),
        sat("sat-b", "10:00"),
        sat("sat-c", "11:00"),
        sat("sat-d", "12:00"),
        sat("sat-e", "13:00"),
        sat("sat-f", "14:00"),
        sun("sun-a", "10:00"),
      ]),
    ).toEqual(["fri-a", "sat-a", "sat-b", "sat-c", "sat-d", "sun-a"]);
  });

  it("leaves out other days, unconfirmed dates and things already over", () => {
    expect(
      ids([
        listing("thu", "2026-12-17T20:00:00+00:00"),
        listing("thu-night", "2026-12-17T22:00:00+00:00", { end: "2026-12-18T02:00:00+00:00" }),
        listing("mon", "2026-12-21T10:00:00+00:00"),
        listing("next-fri", "2026-12-25T19:00:00+00:00"),
        listing("over", "2026-12-11T19:00:00+00:00", { end: "2026-12-13T19:00:00+00:00" }),
        { ...fri("undated", "19:00"), start: null, dateConfirmed: false },
        fri("fri", "19:00"),
      ]),
    ).toEqual(["fri"]);
  });

  it("keeps events that run over several days, and weekly ones on a weekend day", () => {
    const weekly = (day: "fri" | "tue") => ({ every: "week", day, time: "20:00" }) as const;
    expect(
      ids([
        listing("exhibition", "2026-12-01T10:00:00+00:00", { end: "2027-01-10T17:00:00+00:00" }),
        fri("every-fri", "20:00", { recurring: weekly("fri") }),
        listing("every-tue", "2026-12-22T20:00:00+00:00", { recurring: weekly("tue") }),
      ]),
    ).toEqual(["exhibition", "every-fri"]);
  });

  it("counts an event on all weekend once, under its first day", () => {
    const allWeekend = (id: string) => fri(id, "10:00", { end: "2026-12-20T17:00:00+00:00" });
    expect(
      ids([allWeekend("a"), allWeekend("b"), sat("sat", "10:00"), sun("sun-a", "10:00"), sun("sun-b", "11:00")]),
    ).toEqual(["a", "b", "sat", "sun-a", "sun-b"]);
  });

  it("keeps to 25 km from the town centre", () => {
    // 0.2 of a degree north is about 22 km; 0.25 is about 28 km.
    expect(
      ids([fri("near", "19:00", { lat: leeds.lat + 0.2 }), fri("far", "19:00", { lat: leeds.lat + 0.25 })]),
    ).toEqual(["near"]);
  });

  it("shows a repeated title once, at its soonest time", () => {
    expect(
      ids([
        sat("later", "19:00", { title: "Jack and  the Beanstalk " }),
        fri("first", "19:00", { title: "Jack and the beanstalk" }),
      ]),
    ).toEqual(["first"]);
  });

  it("gives an empty list when nothing is on, and leaves the list it was given alone", () => {
    expect(ids([])).toEqual([]);
    const given = [sat("b", "10:00"), fri("a", "10:00")];
    ids(given);
    expect(given.map((one) => one.id)).toEqual(["b", "a"]);
  });

  it("picks six from the sample data, two for each day", () => {
    const picks = weeklyPicks(sampleListings(), leeds, thursday);
    expect(picks).toHaveLength(6);
    for (const day of ["fri", "sat", "sun"] as const) {
      expect(picks.filter((pick) => matchesDay(pick, day, thursday))).toHaveLength(2);
    }
  });
});

describe("webOrigin", () => {
  const staging = "https://sidequest-v2-api-staging.someone.workers.dev";

  it("uses the website's own address when it is set, without a path or slash", () => {
    expect(webOrigin(staging, "https://sidequest.example/")).toBe("https://sidequest.example");
  });

  it("finds the website beside the API on workers.dev", () => {
    expect(webOrigin(staging)).toBe("https://sidequest-v2-web-staging.someone.workers.dev");
    expect(webOrigin(staging, "")).toBe("https://sidequest-v2-web-staging.someone.workers.dev");
  });

  it("changes only the first part of the address, and only the last -api- in it", () => {
    expect(webOrigin("https://my-api-app-api-staging.an-api-team.workers.dev")).toBe(
      "https://my-api-app-web-staging.an-api-team.workers.dev",
    );
  });

  it("gives null when it cannot tell", () => {
    expect(webOrigin("https://api.example.com")).toBeNull();
    expect(webOrigin("https://sidequest-api-staging.example.com")).toBeNull();
    expect(webOrigin("https://something.an-api-team.workers.dev")).toBeNull();
    expect(webOrigin("http://localhost:8787")).toBeNull();
    expect(webOrigin("not an address")).toBeNull();
    expect(webOrigin(staging, "sidequest.example")).toBeNull();
  });
});
