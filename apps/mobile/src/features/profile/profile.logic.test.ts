import { defaultFilters } from "@app/shared";
import {
  aboutLinks,
  codeDigits,
  emptySignIn,
  moodsText,
  reminderText,
  signInCheck,
  signInSheet,
  weeklyEmailText,
} from "./profile.logic";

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

test("the weekly email line speaks of your town, not one town", () => {
  expect(weeklyEmailText()).toBe("Picks for your town every Thursday.");
});

test("Privacy and Help point at the API's own pages, or nowhere without an API address", () => {
  expect(aboutLinks("https://api.example.com/")).toEqual({
    privacy: "https://api.example.com/privacy",
    help: "https://api.example.com/support",
  });
  expect(aboutLinks(undefined)).toEqual({ privacy: null, help: null });
});

const on = { enabled: true, email: true, apple: false, google: false };
const signedOut = { status: "signed-out", email: null, options: on } as const;

test("an email or code is checked before it is sent", () => {
  expect(signInCheck({ ...emptySignIn, email: " sam@example.com " })).toBeNull();
  for (const email of ["", "sam", "sam@example", "sam smith@example.com"]) {
    expect(signInCheck({ ...emptySignIn, email })).toBe("bad_email");
  }
  const code = { ...emptySignIn, step: "code", email: "sam@example.com" } as const;
  expect(signInCheck({ ...code, code: "123456" })).toBeNull();
  expect(signInCheck({ ...code, code: "12345" })).toBe("short_code");
});

test("only the digits of a typed or pasted code are kept, six at most", () => {
  expect(codeDigits("123 456")).toBe("123456");
  expect(codeDigits("12a3-4567")).toBe("123456");
});

test("the sheet says accounts are coming soon until an email can be sent", () => {
  const off = { status: "off", email: null, options: null } as const;
  expect(signInSheet(off, emptySignIn).title).toBe("Accounts are coming soon");
  const noEmail = { ...signedOut, options: { ...on, email: false } };
  expect(signInSheet(noEmail, emptySignIn).kind).toBe("soon");
});

test("the sheet's words follow the step, the wait and who is signed in", () => {
  expect(signInSheet(signedOut, emptySignIn)).toMatchObject({ kind: "email", button: "Email me a link", error: null });
  expect(signInSheet(signedOut, { ...emptySignIn, busy: true }).button).toBe("Sending…");
  const code = { ...emptySignIn, step: "code", email: "sam@example.com" } as const;
  expect(signInSheet(signedOut, code)).toMatchObject({ kind: "code", title: "Check your email", button: "Sign in" });
  expect(signInSheet(signedOut, { ...code, busy: true }).button).toBe("Signing in…");
  const signedIn = { ...signedOut, status: "signed-in", email: "sam@example.com" } as const;
  expect(signInSheet(signedIn, code)).toMatchObject({ kind: "signed-in", title: "You’re signed in" });
});

test("each problem has its own words, and too many tries depends on the step", () => {
  const code = { ...emptySignIn, step: "code" } as const;
  const problems = ["bad_email", "short_code", "no_network", "wrong_code", "too_many_tries", "failed"] as const;
  const words = problems.map((problem) => signInSheet(signedOut, { ...code, problem }).error);
  expect(new Set(words).size).toBe(problems.length);
  expect(signInSheet(signedOut, { ...emptySignIn, problem: "too_many_tries" }).error).toMatch(/Wait a minute/);
  expect(signInSheet(signedOut, { ...code, problem: "too_many_tries" }).error).toMatch(/new code/);
});
