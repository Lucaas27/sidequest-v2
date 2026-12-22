import { z } from "zod";

// GET /sign-in/options on the API: whether accounts are on, and which ways to sign in work.
export const SignInOptions = z.object({
  enabled: z.boolean(),
  email: z.boolean(),
  apple: z.boolean(),
  google: z.boolean(),
});
export type SignInOptions = z.infer<typeof SignInOptions>;

// The error code the API answers with, beside a 429, when one internet address has had all its sign-in emails for today.
export const tooManyEmailsToday = "TOO_MANY_EMAILS_TODAY";

// GET /api/auth/get-session on the API: the signed-in person, or null. Only what the phone reads is kept.
export const SessionReply = z.object({ user: z.object({ email: z.email() }) }).nullable();
export type SessionReply = z.infer<typeof SessionReply>;

// What the phone keeps about accounts, so it still knows who is signed in when the network is gone.
export const KeptAccount = z.object({ options: SignInOptions, email: z.email().nullable() });
export type KeptAccount = z.infer<typeof KeptAccount>;

// What the emailed link carries: the address and the 6-digit code that was sent to it.
export const SignInLink = z.object({
  email: z.email(),
  code: z.string().regex(/^\d{6}$/),
});
export type SignInLink = z.infer<typeof SignInLink>;

const query = (link: SignInLink) => new URLSearchParams({ email: link.email, code: link.code }).toString();

// The web page the email links to. It opens the app, which cannot be linked to from every mail program directly.
export function signInPageUrl(origin: string, link: SignInLink): string {
  return `${origin}/sign-in/open?${query(link)}`;
}

// The address that opens the app's sign-in, for example sidequest-v2://sign-in?email=...&code=...
export function appSignInUrl(scheme: string, link: SignInLink): string {
  return `${scheme}://sign-in?${query(link)}`;
}
