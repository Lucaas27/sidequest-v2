import { sampleListings } from "@app/shared";
import { describe, expect, it } from "vitest";
import {
  dailyCapFrom,
  nextBatch,
  nextTown,
  sendingWeek,
  sendKey,
  type TownWeek,
  townFor,
  type Waiting,
  workFor,
} from "./send.logic.ts";

const now = new Date("2026-12-17T09:00:00Z");
const minutesAgo = (minutes: number) => new Date(now.getTime() - minutes * 60_000).toISOString();
const town = (townSlug: string, more: Partial<TownWeek> = {}): TownWeek => ({
  townSlug,
  picks: null,
  triedAt: null,
  tries: 0,
  ...more,
});
const filled = sampleListings().slice(0, 1);

describe("sendingWeek", () => {
  it.each([
    ["winter, a minute before", "2026-12-17T07:59:59Z", null],
    ["winter, 08:00", "2026-12-17T08:00:00Z", "2026-12-17"],
    ["winter, 11:59", "2026-12-17T11:59:59Z", "2026-12-17"],
    ["winter, 12:00", "2026-12-17T12:00:00Z", null],
    ["summer, a minute before", "2026-07-16T06:59:59Z", null],
    ["summer, 08:00", "2026-07-16T07:00:00Z", "2026-07-16"],
    ["summer, 11:59", "2026-07-16T10:59:59Z", "2026-07-16"],
    ["summer, 12:00", "2026-07-16T11:00:00Z", null],
    ["a Wednesday", "2026-12-16T09:00:00Z", null],
    ["a Friday", "2026-12-18T09:00:00Z", null],
  ])("%s", (_name, time, week) => {
    expect(sendingWeek(new Date(time))).toBe(week);
  });
});

describe("dailyCapFrom", () => {
  it("is 80 unless it is given a whole number, and 0 sends nothing", () => {
    expect(["50", 50, "0", undefined, "", " ", "many", "-1", "2.5"].map(dailyCapFrom)).toEqual([
      50, 50, 0, 80, 80, 80, 80, 80, 80,
    ]);
  });
});

describe("townFor", () => {
  it("is the town picked in the app, else the one kept with the email, and never one we do not know", () => {
    expect(townFor("york", "leeds")).toBe("york");
    expect(townFor(null, "leeds")).toBe("leeds");
    expect(townFor("atlantis", "leeds")).toBe("leeds");
    expect(townFor(null, "atlantis")).toBeNull();
  });
});

describe("workFor", () => {
  it("prepares picks that are not made, sends a filled list, and does nothing for an empty one", () => {
    expect(workFor(town("leeds"), now)).toBe("prepare");
    expect(workFor(town("leeds", { picks: filled }), now)).toBe("send");
    expect(workFor(town("leeds", { picks: [] }), now)).toBeNull();
  });

  it("waits 20 minutes after a failed try, and stops after three", () => {
    expect(workFor(town("leeds", { tries: 1, triedAt: minutesAgo(19) }), now)).toBeNull();
    expect(workFor(town("leeds", { tries: 1, triedAt: minutesAgo(20) }), now)).toBe("prepare");
    expect(workFor(town("leeds", { tries: 2, triedAt: minutesAgo(20), picks: filled }), now)).toBe("send");
    expect(workFor(town("leeds", { tries: 3, triedAt: minutesAgo(180) }), now)).toBeNull();
    // Nothing failed, so there is no wait.
    expect(workFor(town("leeds", { tries: 0, triedAt: minutesAgo(2), picks: filled }), now)).toBe("send");
  });
});

describe("nextTown", () => {
  it("takes a town never tried first, then the one tried least recently, whatever its work is", () => {
    const old = town("york", { triedAt: minutesAgo(30), picks: filled });
    const recent = town("bath", { triedAt: minutesAgo(4) });
    expect(nextTown([recent, old, town("leeds")], now)).toEqual({ townSlug: "leeds", work: "prepare" });
    expect(nextTown([recent, old], now)).toEqual({ townSlug: "york", work: "send" });
  });

  it("breaks ties by slug, and passes over towns without work", () => {
    expect(nextTown([town("york"), town("leeds")], now)?.townSlug).toBe("leeds");
    expect(nextTown([town("bath", { picks: [] }), town("york")], now)?.townSlug).toBe("york");
    expect(nextTown([town("bath", { picks: [] })], now)).toBeNull();
    expect(nextTown([], now)).toBeNull();
  });
});

describe("nextBatch", () => {
  const person = (userId: string, sentWeek: string | null, changedAt = "2026-12-01T10:00:00.000Z"): Waiting => ({
    userId,
    sentWeek,
    changedAt,
  });
  const ids = (people: Waiting[], left = 80) => nextBatch(people, left).map((one) => one.userId);

  it("takes those waiting longest first, since their last email or since they asked for it", () => {
    expect(
      ids([
        person("last-week", "2026-12-10"),
        person("asked-yesterday", null, "2026-12-16T10:00:00.000Z"),
        person("last-month", "2026-11-19"),
        person("b", null),
        person("a", null),
      ]),
    ).toEqual(["last-month", "a", "b", "last-week", "asked-yesterday"]);
  });

  it("takes at most 100, and no more than the cap has left", () => {
    const many = Array.from({ length: 130 }, (_, i) => person(String(i).padStart(3, "0"), null));
    expect(ids(many, 500)).toHaveLength(100);
    expect(ids(many, 7)).toEqual(["000", "001", "002", "003", "004", "005", "006"]);
    expect(ids(many, 0)).toEqual([]);
  });
});

describe("sendKey", () => {
  it("names the week, the town and the people, in any order", async () => {
    // The SHA-256 of "a,b".
    const hash = "1eb7c54d52831bbfe8942af0b1c56b7409523a59ed6ca99c1174fef7eb32c1b5";
    const key = await sendKey("2026-12-17", "leeds", ["b", "a"]);
    expect(key).toBe(`weekly/2026-12-17/leeds/${hash}`);
    expect(await sendKey("2026-12-17", "leeds", ["a", "b"])).toBe(key);
    expect(await sendKey("2026-12-17", "leeds", ["a"])).not.toBe(key);
  });
});
