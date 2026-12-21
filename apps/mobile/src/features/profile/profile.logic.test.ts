import { defaultFilters } from "@app/shared";
import { aboutLinks, moodsText, reminderText, versionText, weeklyEmailText } from "./profile.logic";

test("moods read as their names, or Any when none are picked", () => {
  expect(moodsText({ ...defaultFilters, moods: ["chilled", "outdoorsy"] })).toBe("Chilled, Outdoorsy");
  expect(moodsText({ ...defaultFilters, moods: ["chilled", "outdoorsy", "lively"] })).toBe(
    "Chilled, Outdoorsy, Lively",
  );
  expect(moodsText(defaultFilters)).toBe("Any");
});

test("the reminder reads in hours before", () => {
  expect(reminderText(2)).toBe("2 hours before");
  expect(reminderText(1)).toBe("1 hour before");
});

test("the weekly email line names the town and says it needs an account", () => {
  expect(weeklyEmailText("Leeds")).toBe("Picks for Leeds every Thursday. Needs a free account.");
});

test("the version drops a last .0, like the mockup's Version 1.0", () => {
  expect(versionText("1.0.0")).toBe("Version 1.0");
  expect(versionText("1.2.3")).toBe("Version 1.2.3");
  expect(versionText("unknown")).toBe("Version unknown");
});

test("Privacy and Help point at the API's own pages, or nowhere without an API address", () => {
  expect(aboutLinks("https://api.example.com/")).toEqual({
    privacy: "https://api.example.com/privacy",
    help: "https://api.example.com/support",
  });
  expect(aboutLinks(undefined)).toEqual({ privacy: null, help: null });
});
