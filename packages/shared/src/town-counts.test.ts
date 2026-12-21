import { expect, test } from "vitest";
import { KeptTownCount, TownCounts } from "./index.ts";

test("TownCounts is a whole number of listings per town slug", () => {
  expect(TownCounts.safeParse({ counts: { leeds: 18, london: 0 } }).success).toBe(true);
  expect(TownCounts.safeParse({ counts: {} }).success).toBe(true);
  expect(TownCounts.safeParse({ counts: { leeds: -1 } }).success).toBe(false);
  expect(TownCounts.safeParse({ counts: { leeds: 1.5 } }).success).toBe(false);
  expect(TownCounts.safeParse({ counts: { leeds: "18" } }).success).toBe(false);
  expect(TownCounts.safeParse({ leeds: 18 }).success).toBe(false);
});

test("KeptTownCount is a count with the UK date it was made on", () => {
  expect(KeptTownCount.safeParse({ count: 18, date: "2026-12-18" }).success).toBe(true);
  expect(KeptTownCount.safeParse({ count: 18, date: "18 December" }).success).toBe(false);
  expect(KeptTownCount.safeParse({ count: 18 }).success).toBe(false);
});
