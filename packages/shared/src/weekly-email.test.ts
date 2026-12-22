import { expect, test } from "vitest";
import { WeeklyEmailChoice, WeeklyEmailReply } from "./index.ts";

test("WeeklyEmailChoice is on or off, and a town", () => {
  expect(WeeklyEmailChoice.parse({ on: true, townSlug: "york" })).toEqual({ on: true, townSlug: "york" });
  expect(WeeklyEmailChoice.safeParse({ on: false, townSlug: "york" }).success).toBe(true);
  for (const bad of [
    {},
    { on: true },
    { townSlug: "york" },
    { on: "true", townSlug: "york" },
    { on: 1, townSlug: "" },
  ]) {
    expect(WeeklyEmailChoice.safeParse(bad).success).toBe(false);
  }
});

test("WeeklyEmailReply says only whether the email is on", () => {
  expect(WeeklyEmailReply.parse({ on: false, token: "secret" })).toEqual({ on: false });
  expect(WeeklyEmailReply.safeParse({}).success).toBe(false);
});
