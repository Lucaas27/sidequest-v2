import { expect, test } from "vitest";
import { unsubscribeUrl, WeeklyEmailChoice, WeeklyEmailReply } from "./index.ts";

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

test("unsubscribeUrl is the address that turns the email off, with the token kept safe in it", () => {
  expect(unsubscribeUrl("https://api.example.com", "0a1b")).toBe(
    "https://api.example.com/weekly-email/unsubscribe?token=0a1b",
  );
  const odd = new URL(unsubscribeUrl("http://localhost:8787", "a&b=c d"));
  expect(odd.searchParams.get("token")).toBe("a&b=c d");
});
