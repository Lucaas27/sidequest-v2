import { defaultFilters } from "@app/shared";
import {
  aboutLinks,
  codeDigits,
  deleteSheet,
  emptySignIn,
  linkedForm,
  linkResult,
  moodsText,
  reminderText,
  type SheetAccount,
  signInCheck,
  signInSheet,
  weeklyEmailProblem,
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

test("the weekly email line asks for an account, or names the town once signed in", () => {
  expect(weeklyEmailText(null)).toBe("Picks for your town every Thursday. Needs a free account.");
  expect(weeklyEmailText({ town: "Leeds" })).toBe("Picks for Leeds every Thursday.");
});

test("a weekly email choice that did not go through says why", () => {
  expect(weeklyEmailProblem("no_network")).toBe(
    "You’re offline, or we can’t be reached. Check your connection and try again.",
  );
  expect(weeklyEmailProblem("failed")).toBe("Something went wrong with your weekly email. Try again in a moment.");
});

test("Privacy and Help point at the API's own pages, or nowhere without an API address", () => {
  expect(aboutLinks("https://api.example.com/")).toEqual({
    privacy: "https://api.example.com/privacy",
    help: "https://api.example.com/support",
  });
  expect(aboutLinks(undefined)).toEqual({ privacy: null, help: null });
});

const on = { enabled: true, email: true, apple: false, google: false };
const signedOut = { status: "signed-out", email: null, options: on, providers: [] } as const;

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
  const off = { status: "off", email: null, options: null, providers: [] } as const;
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

test("each problem has its own words, and too many tries depends on the way", () => {
  const code = { ...emptySignIn, step: "code" } as const;
  const problems = [
    "bad_email",
    "bad_link",
    "short_code",
    "no_network",
    "wrong_code",
    "code_used_up",
    "too_many_tries",
    "too_many_emails_today",
    "failed",
  ] as const;
  const words = problems.map((problem) => signInSheet(signedOut, { ...code, problem }).error);
  expect(new Set(words).size).toBe(problems.length);
  // The server's limit on emailed codes lasts ten minutes, and a new code does not get round it.
  for (const step of ["email", "code"] as const) {
    expect(signInSheet(signedOut, { ...emptySignIn, step, problem: "too_many_tries" }).error).toBe(
      "Too many tries. Wait 10 minutes and try again.",
    );
  }
  expect(signInSheet(signedOut, { ...emptySignIn, problem: "too_many_emails_today" }).error).toBe(
    "Too many sign-in emails today. Try again tomorrow.",
  );
  const apple = { ...emptySignIn, way: "apple", problem: "too_many_tries" } as const;
  expect(signInSheet({ ...signedOut, providers: ["apple"] }, apple).providerError).toMatch(/Wait a minute/);
  expect(signInSheet(signedOut, { ...code, problem: "code_used_up" }).error).toBe(
    "Too many tries. Get a new code and try again.",
  );
});

const link = { email: "sam@example.com", code: "123456" };

test("how the emailed link went reaches Profile as the sheet to open", () => {
  expect(linkedForm(linkResult(link, null))).toEqual(emptySignIn);
  expect(linkedForm(linkResult(link, "wrong_code"))).toEqual({
    ...emptySignIn,
    ...link,
    step: "code",
    problem: "wrong_code",
  });
  expect(linkedForm(linkResult(null, null))).toEqual({ ...emptySignIn, problem: "bad_link" });
});

test("Join free elsewhere in the app opens the sheet at its first step", () => {
  expect(linkedForm({ link: "join" })).toEqual(emptySignIn);
});

test("Profile opened without a link, or with words it does not know, opens no sheet", () => {
  expect(linkedForm({})).toBeNull();
  expect(linkedForm({ link: "something", ...link })).toBeNull();
  // A problem with a code needs the address and the code it was about.
  expect(linkedForm({ link: "wrong_code", email: "sam" })).toEqual({ ...emptySignIn, problem: "bad_link" });
});

test("a link that did not work is never hidden behind coming soon or who is signed in", () => {
  const off = { status: "off", email: null, options: null, providers: [] } as const;
  const badLink = { ...emptySignIn, problem: "bad_link" } as const;
  expect(signInSheet(off, badLink)).toMatchObject({ kind: "not-signed-in", title: "You’re not signed in" });
  expect(signInSheet(off, badLink).lines[0]).toMatch(/That link didn’t work/);
  const signedIn = { ...signedOut, status: "signed-in", email: "sam@example.com" } as const;
  expect(signInSheet(signedIn, badLink).lines).toEqual([
    expect.stringMatching(/That link didn’t work/),
    "You’re still using sam@example.com.",
  ]);
  // Tapping a used link again, when it already signed this person in, is not a problem.
  const again = { ...emptySignIn, ...link, step: "code", problem: "wrong_code" } as const;
  expect(signInSheet(signedIn, again).lines).toEqual(["You’re using sam@example.com."]);
});

test("the Continue with buttons show with the email, and alone when the server cannot email a code", () => {
  const both = { ...signedOut, providers: ["apple", "google"] } as SheetAccount;
  const email = signInSheet(both, emptySignIn);
  expect(email).toMatchObject({ kind: "email", providers: ["apple", "google"] });
  expect(email.lines[0]).toMatch(/^Or type your email/);
  expect(signInSheet(signedOut, emptySignIn).lines[0]).toMatch(/^Type your email/);
  const alone = signInSheet({ ...both, options: { ...on, email: false } }, emptySignIn);
  expect(alone).toMatchObject({ kind: "providers", providers: ["apple", "google"], button: "Not now" });
  // Not on the step for the code, where the person has already chosen the email.
  expect(signInSheet(both, { ...emptySignIn, step: "code" }).providers).toEqual([]);
});

test("a problem with Apple or Google is said by the buttons, not at the email", () => {
  const both = { ...signedOut, providers: ["apple", "google"] } as SheetAccount;
  const failed = { ...emptySignIn, way: "apple", problem: "failed" } as const;
  expect(signInSheet(both, failed)).toMatchObject({
    error: null,
    providerError: "We couldn’t sign you in. Try again in a moment.",
  });
  expect(signInSheet(both, { ...emptySignIn, problem: "failed" })).toMatchObject({
    error: "We couldn’t send the email. Try again in a moment.",
    providerError: null,
  });
  expect(signInSheet(both, { ...failed, problem: null, busy: true }).button).toBe("Email me a link");
});

test("the delete sheet asks, waits, and says what went wrong", () => {
  expect(deleteSheet("ask")).toMatchObject({ error: null, button: "Delete account", back: "Keep my account" });
  expect(deleteSheet("deleting")).toMatchObject({ error: null, button: "Deleting…", back: null });
  const words = (["no_network", "too_many_tries", "failed"] as const).map((step) => deleteSheet(step));
  expect(new Set(words.map((w) => w.error)).size).toBe(3);
  for (const w of words) expect(w).toMatchObject({ button: "Delete account", back: "Keep my account" });
});
