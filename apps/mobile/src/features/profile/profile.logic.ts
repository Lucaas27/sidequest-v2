import { type Filters, moodNames, SignInLink } from "@app/shared";
import type { Account, AuthError, Provider } from "../../store/account";

// The words on Profile that the shared format functions do not give.

// The Moods row: every chosen mood by name, or 'Any' when none are picked.
export function moodsText(filters: Filters): string {
  return filters.moods.length === 0 ? "Any" : filters.moods.map((m) => moodNames[m]).join(", ");
}

// The Saved reminders row and its choices: '1 hour before', '2 hours before'.
export function reminderText(hours: number): string {
  return `${hours} ${hours === 1 ? "hour" : "hours"} before`;
}

// The line under Weekly email. signedIn holds the shown town's name, and is null when nobody is signed in.
export function weeklyEmailText(signedIn: { town: string | undefined } | null): string {
  if (!signedIn) return "Picks for your town every Thursday. Needs a free account.";
  return `Picks for ${signedIn.town ?? "your town"} every Thursday.`;
}

// Why the weekly email choice could not be read or changed.
export function weeklyEmailProblem(error: AuthError): string {
  return error === "no_network" ? offlineText : "Something went wrong with your weekly email. Try again in a moment.";
}

// The switch's states for the developer screen (?weeklyEmail=...), whoever is really signed in.
export const weeklyEmailPreviews = {
  on: { on: true, problem: null },
  off: { on: false, problem: null },
  failed: { on: false, problem: "failed" },
} satisfies Record<string, { on: boolean; problem: AuthError | null }>;
export type WeeklyEmailPreview = keyof typeof weeklyEmailPreviews;

export function weeklyEmailPreview(name: string | undefined): WeeklyEmailPreview | null {
  return name !== undefined && Object.hasOwn(weeklyEmailPreviews, name) ? (name as WeeklyEmailPreview) : null;
}

export const benefits = [
  "See every pick, not just 3 a day (6 at weekends)",
  "Keep your saved list on all your devices",
  "Get the weekly email of picks for your town",
];

export const accountsSoonLines = [
  "Soon you’ll be able to sign in or join free to see every pick, keep your saved list on all your devices and get the weekly email.",
  "Until then, everything you choose stays on this phone.",
];

export const moneyLines = [
  "Sidequest is free to use. When you book through Sidequest, the provider may pay us a small fee.",
  "Your price stays the same as booking with the provider yourself.",
];

// The API's own pages, or null when the build has no API address.
export function aboutLinks(apiUrl: string | undefined): { privacy: string | null; help: string | null } {
  const base = apiUrl ? apiUrl.replace(/\/+$/, "") : null;
  return { privacy: base ? `${base}/privacy` : null, help: base ? `${base}/support` : null };
}

// The sign-in sheet: type an email, then the 6-digit code that was sent to it.
export type SignInProblem = Exclude<AuthError, "cancelled"> | "bad_email" | "short_code" | "bad_link";
export type SignInForm = {
  step: "email" | "code";
  // What was tried last: the email and its code, or Apple or Google. A problem is about this.
  way: "email" | Provider;
  email: string;
  code: string;
  problem: SignInProblem | null;
  // True while waiting for the server.
  busy: boolean;
};
export const emptySignIn: SignInForm = {
  step: "email",
  way: "email",
  email: "",
  code: "",
  problem: null,
  busy: false,
};

// What is wrong with what was typed at this step, or null when it can be sent.
export function signInCheck(form: SignInForm): SignInProblem | null {
  if (form.step === "email") return SignInLink.shape.email.safeParse(form.email.trim()).success ? null : "bad_email";
  return SignInLink.shape.code.safeParse(form.code).success ? null : "short_code";
}

// A pasted code can have spaces or a dash in it.
export function codeDigits(text: string): string {
  return text.replace(/\D/g, "").slice(0, 6);
}

const offlineText = "You’re offline, or we can’t be reached. Check your connection and try again.";

function problemText({ step, way, problem }: SignInForm): string | null {
  switch (problem) {
    case null:
      return null;
    case "bad_email":
      return "That doesn’t look like an email address. Check it and try again.";
    case "bad_link":
      return "That link didn’t work. Use your email to get a new one.";
    case "short_code":
      return "Type all 6 digits of the code.";
    case "wrong_code":
      return "That code didn’t work. Check it, or get a new one if it’s more than 5 minutes old.";
    case "no_network":
      return offlineText;
    case "code_used_up":
      return "Too many tries. Get a new code and try again.";
    case "too_many_tries":
      // The server's limit on emailed codes lasts ten minutes (signInLimits in the API); Apple's and Google's is shorter.
      return way === "email"
        ? "Too many tries. Wait 10 minutes and try again."
        : "Too many tries. Wait a minute and try again.";
    case "too_many_emails_today":
      return "Too many sign-in emails today. Try again tomorrow.";
    case "failed":
      return step === "email" && way === "email"
        ? "We couldn’t send the email. Try again in a moment."
        : "We couldn’t sign you in. Try again in a moment.";
  }
}

export type SignInSheetView = {
  kind: "soon" | "not-signed-in" | "providers" | "email" | "code" | "signed-in";
  title: string;
  lines: string[];
  // What is in the field, on the steps that have one.
  value: string;
  error: string | null;
  // The Continue with buttons, and what went wrong with one of them.
  providers: readonly Provider[];
  providerError: string | null;
  // The main button, and the quieter link under it.
  button: string;
  back: string | null;
};

// The words on the Continue with buttons.
export const providerNames: Record<Provider, string> = { apple: "Apple", google: "Google" };

// What the sheet needs to know about the account.
export type SheetAccount = Pick<Account, "status" | "email" | "options" | "providers">;

// What the sheet shows. Accounts are 'coming soon' until the server offers a way to sign in. A problem with the email at
// that point can only come from the emailed link, and is said instead.
export function signInSheet(account: SheetAccount, form: SignInForm): SignInSheetView {
  const plain = { value: "", error: null, back: null, providers: [], providerError: null };
  const problem = problemText(form);
  const error = form.way === "email" ? problem : null;
  const providerError = form.way === "email" ? null : problem;
  if (account.status === "signed-in") {
    // A used link tapped again by the person it signed in is no problem.
    const failed = problem !== null && form.email !== account.email;
    return {
      ...plain,
      kind: "signed-in",
      title: "You’re signed in",
      lines: failed ? [problem, `You’re still using ${account.email}.`] : [`You’re using ${account.email}.`],
      button: "Done",
    };
  }
  if (account.status === "off" || !account.options?.email) {
    if (error) {
      return { ...plain, kind: "not-signed-in", title: "You’re not signed in", lines: [error], button: "OK" };
    }
    if (account.status !== "off" && account.providers.length > 0) {
      return {
        ...plain,
        kind: "providers",
        title: "Sign in or join free",
        lines: ["You don’t need a password."],
        providers: account.providers,
        providerError,
        button: "Not now",
      };
    }
    return { ...plain, kind: "soon", title: "Accounts are coming soon", lines: accountsSoonLines, button: "OK" };
  }
  if (form.step === "email") {
    return {
      kind: "email",
      title: "Sign in or join free",
      lines: [
        `${account.providers.length > 0 ? "Or type" : "Type"} your email and we’ll send you a link to sign in with. You don’t need a password.`,
      ],
      value: form.email,
      error,
      providers: account.providers,
      providerError,
      button: form.busy && form.way === "email" ? "Sending…" : "Email me a link",
      back: null,
    };
  }
  return {
    ...plain,
    kind: "code",
    title: "Check your email",
    lines: [
      `We sent an email to ${form.email}. Tap the link in it on this phone, or type its 6-digit code here, within 5 minutes.`,
    ],
    value: form.code,
    error,
    button: form.busy ? "Signing in…" : "Sign in",
    back: "Change email or get a new code",
  };
}

// The emailed link opens the sign-in page, which signs in and then opens Profile with how it went in its address.
// Without a link (it was missing something) or with an error, the sheet says what went wrong.
export type LinkParams = { link?: string; email?: string; code?: string };
const linkProblems: readonly string[] = [
  "no_network",
  "wrong_code",
  "code_used_up",
  "too_many_tries",
  "failed",
] satisfies readonly SignInProblem[];

export function linkResult(link: SignInLink | null, error: AuthError | null): LinkParams {
  if (!link) return { link: "bad_link" };
  return error ? { link: error, ...link } : { link: "signed_in" };
}

// The sheet to open for that address, or null when Profile was not opened by a link.
export function linkedForm({ link, email, code }: LinkParams): SignInForm | null {
  // 'join' is not from the email: Explore and a locked details page open Profile with it from their Join free button.
  if (link === "signed_in" || link === "join") return emptySignIn;
  if (link === "bad_link") return { ...emptySignIn, problem: "bad_link" };
  if (!link || !linkProblems.includes(link)) return null;
  const sent = SignInLink.safeParse({ email, code });
  if (!sent.success) return { ...emptySignIn, problem: "bad_link" };
  return { ...emptySignIn, ...sent.data, step: "code", problem: link as SignInProblem };
}

// The sheet's states for the developer screen (?signIn=...), whatever the server says.
const previewAccount: SheetAccount = {
  status: "signed-out",
  email: null,
  options: { enabled: true, email: true, apple: false, google: false },
  providers: [],
};
const previewProviders: SheetAccount = { ...previewAccount, providers: ["apple", "google"] };
const previewOff: SheetAccount = { status: "off", email: null, options: null, providers: [] };
const previewCode: SignInForm = { ...emptySignIn, step: "code", email: "sam@example.com" };
export const signInPreviews = {
  email: signInSheet(previewAccount, emptySignIn),
  code: signInSheet(previewAccount, previewCode),
  "wrong-code": signInSheet(previewAccount, { ...previewCode, code: "000000", problem: "wrong_code" }),
  "no-network": signInSheet(previewAccount, { ...emptySignIn, email: "sam@example.com", problem: "no_network" }),
  "too-many-emails": signInSheet(previewAccount, {
    ...emptySignIn,
    email: "sam@example.com",
    problem: "too_many_emails_today",
  }),
  providers: signInSheet(previewProviders, emptySignIn),
  "provider-failed": signInSheet(previewProviders, { ...emptySignIn, way: "apple", problem: "failed" }),
  "providers-only": signInSheet(
    { ...previewProviders, options: { enabled: true, email: false, apple: true, google: true } },
    emptySignIn,
  ),
  soon: signInSheet(previewOff, emptySignIn),
  "bad-link": signInSheet(previewAccount, { ...emptySignIn, problem: "bad_link" }),
  "link-no-network": signInSheet(previewOff, { ...previewCode, code: "123456", problem: "no_network" }),
  "signed-in": signInSheet({ ...previewAccount, status: "signed-in", email: "sam@example.com" }, emptySignIn),
};
export type SignInPreview = keyof typeof signInPreviews;

export function signInPreview(name: string | undefined): SignInPreview | null {
  return name !== undefined && Object.hasOwn(signInPreviews, name) ? (name as SignInPreview) : null;
}

// Deleting the account: the sheet asks once, then waits for the server. An AuthError is why the last try did not work.
export type DeleteStep = "ask" | "deleting" | AuthError;

function deleteProblem(step: DeleteStep): string | null {
  switch (step) {
    case "ask":
    case "deleting":
      return null;
    case "no_network":
      return offlineText;
    case "too_many_tries":
      return "Too many tries. Wait a minute and try again.";
    default:
      return "We couldn’t delete your account. Try again in a moment. If it still doesn’t work, sign out, sign in again and then try.";
  }
}

export type DeleteSheetView = {
  title: string;
  lines: string[];
  error: string | null;
  // The main button, and the quieter one under it, which is gone once the account is being deleted.
  button: string;
  back: string | null;
};

export function deleteSheet(step: DeleteStep): DeleteSheetView {
  const deleting = step === "deleting";
  return {
    title: "Delete your account?",
    lines: [
      "This deletes your Sidequest account for good. You can’t undo it.",
      "The things you’ve saved and chosen stay on this phone.",
    ],
    error: deleteProblem(step),
    button: deleting ? "Deleting…" : "Delete account",
    back: deleting ? null : "Keep my account",
  };
}

// The signed-in page for the developer screen (?account=...), whoever is really signed in. delete is the open sheet.
export const previewEmail = "sam@example.com";
export const accountPreviews = {
  "signed-in": { delete: null },
  delete: { delete: "ask" },
  deleting: { delete: "deleting" },
  "delete-no-network": { delete: "no_network" },
  "delete-failed": { delete: "failed" },
} satisfies Record<string, { delete: DeleteStep | null }>;
export type AccountPreview = keyof typeof accountPreviews;

export function accountPreview(name: string | undefined): AccountPreview | null {
  return name !== undefined && Object.hasOwn(accountPreviews, name) ? (name as AccountPreview) : null;
}
