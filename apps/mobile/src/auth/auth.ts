// The only phone file that imports Better Auth. Everything else talks to the sign-in server through this module.

import {
  AccountState,
  SessionReply,
  SignInOptions,
  tooManyEmailsToday,
  type WeeklyEmailChoice,
  WeeklyEmailReply,
} from "@app/shared";
import { expoClient } from "@better-auth/expo/client";
import { emailOTPClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import * as Apple from "expo-apple-authentication";
import { AuthRequest, exchangeCodeAsync, TokenError } from "expo-auth-session";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

// The phone's own address scheme, the same as scheme in app.config.ts and APP_SCHEME on the API.
export const appScheme = "sidequest-v2";

// Why a sign-in step did not work, in words a screen can pick its message by. 'cancelled' is the person closing Apple's
// or Google's window, which is not a problem to show.
// 'code_used_up' is one code with no tries left, which a new code puts right; 'too_many_tries' is the server's limit on
// requests, which only waiting does. 'too_many_emails_today' is its limit on emailed codes in one day.
export type AuthError =
  | "no_network"
  | "wrong_code"
  | "code_used_up"
  | "too_many_tries"
  | "too_many_emails_today"
  | "failed"
  | "cancelled";
export type Provider = "apple" | "google";
export type AuthResult<T> = { ok: true; value: T } | { ok: false; error: AuthError };

// The server address the app was built with, without a trailing slash, or null. Read on each call so tests can set it.
export function apiUrl(): string | null {
  const url = process.env.EXPO_PUBLIC_API_URL;
  return url ? url.replace(/\/+$/, "") : null;
}

function makeClient(baseURL: string) {
  return createAuthClient({
    baseURL,
    // Looks fetch up on each call rather than keeping the one there was when the client was made.
    fetchOptions: { customFetchImpl: (input, init) => fetch(input instanceof URL ? input.toString() : input, init) },
    plugins: [expoClient({ scheme: appScheme, storagePrefix: appScheme, storage: SecureStore }), emailOTPClient()],
  });
}

let made: { baseURL: string; client: ReturnType<typeof makeClient> } | null = null;

function client(): ReturnType<typeof makeClient> | null {
  const baseURL = apiUrl();
  if (!baseURL) return null;
  if (made?.baseURL !== baseURL) made = { baseURL, client: makeClient(baseURL) };
  return made.client;
}

type ServerError = { status?: number; code?: string } | null | undefined;

// Better Auth's error codes for a code that does not match, has run out or has no tries left, and the server's limits.
function errorFrom(error: ServerError): AuthError {
  if (!error) return "failed";
  if (error.code === "TOO_MANY_ATTEMPTS") return "code_used_up";
  if (error.code === tooManyEmailsToday) return "too_many_emails_today";
  if (error.status === 429) return "too_many_tries";
  if (error.code === "INVALID_OTP" || error.code === "OTP_EXPIRED") return "wrong_code";
  if (!error.status) return "no_network";
  return "failed";
}

// Runs one call to the server; a call that never gets an answer is no_network.
async function ask<T>(call: () => Promise<AuthResult<T>>): Promise<AuthResult<T>> {
  try {
    return await call();
  } catch (error: unknown) {
    console.warn("Could not reach the sign-in server.", error);
    return { ok: false, error: "no_network" };
  }
}

const noServer: AuthResult<never> = { ok: false, error: "failed" };

// Whether accounts are on and which ways to sign in work (GET /sign-in/options).
export function signInOptions(): Promise<AuthResult<SignInOptions>> {
  const base = apiUrl();
  if (!base) return Promise.resolve(noServer);
  return ask(async () => {
    const res = await fetch(`${base}/sign-in/options`, { headers: { accept: "application/json" } });
    if (!res.ok) return { ok: false, error: "failed" };
    const options = SignInOptions.safeParse(await res.json());
    return options.success ? { ok: true, value: options.data } : { ok: false, error: "failed" };
  });
}

// Asks the server to email a sign-in link with its 6-digit code to this address.
export function sendLink(email: string): Promise<AuthResult<null>> {
  const auth = client();
  if (!auth) return Promise.resolve(noServer);
  return ask(async () => {
    const { error } = await auth.emailOtp.sendVerificationOtp({ email, type: "sign-in" });
    return error ? { ok: false, error: errorFrom(error) } : { ok: true, value: null };
  });
}

// Signs in with the emailed code. The session is kept in the phone's keychain by Better Auth's Expo plugin.
export function signInWithCode(email: string, code: string): Promise<AuthResult<{ email: string }>> {
  const auth = client();
  if (!auth) return Promise.resolve(noServer);
  return ask(async () => {
    const { data, error } = await auth.signIn.emailOtp({ email, otp: code });
    if (error || !data) return { ok: false, error: errorFrom(error) };
    return { ok: true, value: { email: data.user.email } };
  });
}

// Google's id for the iPhone app, or null when the build has none. The server's GOOGLE_CLIENT_ID must be the same one,
// because Google names it in the token. Only iPhones: Android needs an id and a way back into the app of its own.
function googleClientId(): string | null {
  return (Platform.OS === "ios" && process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID) || null;
}

// Whether this phone and build can sign in this way at all, whatever the server offers.
export function canUse(provider: Provider): boolean {
  return provider === "apple" ? Platform.OS === "ios" : googleClientId() !== null;
}

// Swaps a token from Apple or Google for a session on our server, kept in the keychain like the emailed code's.
function signInWithToken(provider: Provider, token: string): Promise<AuthResult<{ email: string }>> {
  const auth = client();
  if (!auth) return Promise.resolve(noServer);
  return ask(async () => {
    const { data, error } = await auth.signIn.social({ provider, idToken: { token } });
    if (error) return { ok: false, error: errorFrom(error) };
    const reply = SessionReply.safeParse(data);
    return reply.success && reply.data
      ? { ok: true, value: { email: reply.data.user.email } }
      : { ok: false, error: "failed" };
  });
}

// Shows Apple's own sign-in window, then signs in on our server. Only the address is asked for, not the name.
export async function signInWithApple(): Promise<AuthResult<{ email: string }>> {
  if (!canUse("apple")) return noServer;
  let token: string | null;
  try {
    const signedIn = await Apple.signInAsync({ requestedScopes: [Apple.AppleAuthenticationScope.EMAIL] });
    token = signedIn.identityToken;
  } catch (error: unknown) {
    if ((error as { code?: unknown } | null)?.code === "ERR_REQUEST_CANCELED") return { ok: false, error: "cancelled" };
    console.warn("Sign in with Apple did not work.", error);
    return { ok: false, error: "failed" };
  }
  return token ? signInWithToken("apple", token) : { ok: false, error: "failed" };
}

const googlePages = {
  authorizationEndpoint: "https://accounts.google.com/o/oauth2/v2/auth",
  tokenEndpoint: "https://oauth2.googleapis.com/token",
};

// Shows Google's sign-in page in the phone's browser window, swaps the code it gives for a token, then signs in on our
// server. The way back is the client id turned round, as Google wants for iPhone apps; iOS hands it to the window that
// is open, so app.config.ts does not list it.
export async function signInWithGoogle(): Promise<AuthResult<{ email: string }>> {
  const clientId = googleClientId();
  if (!clientId) return noServer;
  const redirectUri = `${clientId.split(".").reverse().join(".")}:/oauthredirect`;
  let request: AuthRequest;
  let code: string | undefined;
  try {
    request = new AuthRequest({ clientId, redirectUri, scopes: ["openid", "email"] });
    const result = await request.promptAsync(googlePages);
    if (result.type === "cancel" || result.type === "dismiss") return { ok: false, error: "cancelled" };
    // Saying no on Google's page is the same as closing it.
    if (result.type === "error" && result.params.error === "access_denied") return { ok: false, error: "cancelled" };
    if (result.type === "success") code = result.params.code;
  } catch (error: unknown) {
    console.warn("Sign in with Google did not work.", error);
    return { ok: false, error: "failed" };
  }
  if (!code) return { ok: false, error: "failed" };
  const swap = { clientId, redirectUri, code, extraParams: { code_verifier: request.codeVerifier ?? "" } };
  const token = await ask<string>(async () => {
    try {
      const { idToken } = await exchangeCodeAsync(swap, googlePages);
      return idToken ? { ok: true, value: idToken } : { ok: false, error: "failed" };
    } catch (error: unknown) {
      if (error instanceof TokenError) return { ok: false, error: "failed" };
      throw error;
    }
  });
  return token.ok ? signInWithToken("google", token.value) : token;
}

// The signed-in person's address from the kept session, or null when nobody is signed in.
export function session(): Promise<AuthResult<string | null>> {
  const auth = client();
  if (!auth) return Promise.resolve(noServer);
  return ask(async () => {
    const { data, error } = await auth.getSession();
    if (error) return { ok: false, error: errorFrom(error) };
    const reply = SessionReply.safeParse(data ?? null);
    return reply.success ? { ok: true, value: reply.data?.user.email ?? null } : { ok: false, error: "failed" };
  });
}

// Signs out. The phone forgets its session even when the server cannot be reached.
export function signOut(): Promise<AuthResult<null>> {
  const auth = client();
  if (!auth) return Promise.resolve(noServer);
  return ask(async () => {
    const { error } = await auth.signOut();
    return error ? { ok: false, error: errorFrom(error) } : { ok: true, value: null };
  });
}

// Deletes the signed-in person's account for good (DELETE /account). Only once the server says it is gone does the
// phone forget its session.
export function deleteAccount(): Promise<AuthResult<null>> {
  const base = apiUrl();
  const auth = client();
  if (!base || !auth) return Promise.resolve(noServer);
  return ask(async () => {
    // Outside /api/auth Better Auth does not add the session, so it is sent by hand, the way its Expo plugin does.
    const cookie = await auth.getCookie();
    const res = await fetch(`${base}/account`, { method: "DELETE", headers: { cookie }, credentials: "omit" });
    if (!res.ok) return { ok: false, error: errorFrom({ status: res.status }) };
    // The session is already gone on the server, so how this goes there does not matter.
    await signOut();
    return { ok: true, value: null };
  });
}

// How long to wait for an answer about the account before giving up, so one lost answer does not hold up later calls.
const accountTimeoutMs = 20_000;

class NotSignedIn extends Error {}

// One call under /account as the signed-in person. It throws when there is no answer.
async function askAccount(
  path: "/account/state" | "/account/weekly-email",
  method: "GET" | "PUT",
  body?: AccountState | WeeklyEmailChoice,
): Promise<Response> {
  const base = apiUrl();
  const cookie = await client()?.getCookie();
  if (!base || !cookie) throw new NotSignedIn("Nobody is signed in");
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), accountTimeoutMs);
  try {
    return await fetch(`${base}${path}`, {
      method,
      // The session comes from the keychain, not from cookies the phone may keep by itself.
      credentials: "omit",
      headers: { accept: "application/json", cookie, ...(body ? { "content-type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: stop.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

// The account's copy of the person's saved things and choices, or null when it has none yet. Throws when it cannot
// be read, so a copy this app does not understand is never written over.
export async function accountState(): Promise<AccountState | null> {
  const res = await askAccount("/account/state", "GET");
  if (res.status === 404 && (await res.json())?.error === "no_account_state") return null;
  if (!res.ok) throw new Error(`The server answered ${res.status}`);
  return AccountState.parse(await res.json());
}

// Replaces the account's copy. Throws when the server did not take it.
export async function sendAccountState(state: AccountState): Promise<void> {
  const res = await askAccount("/account/state", "PUT", state);
  if (!res.ok) throw new Error(`The server answered ${res.status}`);
}

function askWeeklyEmail(method: "GET" | "PUT", choice?: WeeklyEmailChoice): Promise<AuthResult<boolean>> {
  return ask(async () => {
    try {
      const res = await askAccount("/account/weekly-email", method, choice);
      if (!res.ok) return { ok: false, error: "failed" };
      const reply = WeeklyEmailReply.safeParse(await res.json());
      return reply.success ? { ok: true, value: reply.data.on } : { ok: false, error: "failed" };
    } catch (error: unknown) {
      // The phone may have lost its session; that is not the network's fault.
      if (error instanceof NotSignedIn) return { ok: false, error: "failed" };
      throw error;
    }
  });
}

// Whether the signed-in person gets the weekly email. The server holds the only copy of this choice.
export function weeklyEmail(): Promise<AuthResult<boolean>> {
  return askWeeklyEmail("GET");
}

// Turns the weekly email on or off for the signed-in person, with the town its picks are for. Gives what is now kept.
export function setWeeklyEmail(choice: WeeklyEmailChoice): Promise<AuthResult<boolean>> {
  return askWeeklyEmail("PUT", choice);
}
