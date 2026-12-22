// The only phone file that imports Better Auth. Everything else talks to the sign-in server through this module.

import { AccountState, SessionReply, SignInOptions } from "@app/shared";
import { expoClient } from "@better-auth/expo/client";
import { emailOTPClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import * as SecureStore from "expo-secure-store";

// The phone's own address scheme, the same as scheme in app.config.ts and APP_SCHEME on the API.
export const appScheme = "sidequest-v2";

// Why a sign-in step did not work, in words a screen can pick its message by.
export type AuthError = "no_network" | "wrong_code" | "too_many_tries" | "failed";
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

// Better Auth's error codes for a code that does not match or has run out, and our own too-many-tries answer.
function errorFrom(error: ServerError): AuthError {
  if (!error) return "failed";
  if (error.status === 429 || error.code === "TOO_MANY_ATTEMPTS") return "too_many_tries";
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

// How long to wait for the account's copy before giving up, so one lost answer does not hold up later syncs.
const accountTimeoutMs = 20_000;

// One call to /account/state as the signed-in person. It throws when there is no answer.
async function askAccount(method: "GET" | "PUT", state?: AccountState): Promise<Response> {
  const base = apiUrl();
  const cookie = await client()?.getCookie();
  if (!base || !cookie) throw new Error("Nobody is signed in");
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), accountTimeoutMs);
  try {
    return await fetch(`${base}/account/state`, {
      method,
      // The session comes from the keychain, not from cookies the phone may keep by itself.
      credentials: "omit",
      headers: { accept: "application/json", cookie, ...(state ? { "content-type": "application/json" } : {}) },
      body: state ? JSON.stringify(state) : undefined,
      signal: stop.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

// The account's copy of the person's saved things and choices, or null when it has none yet. Throws when it cannot
// be read, so a copy this app does not understand is never written over.
export async function accountState(): Promise<AccountState | null> {
  const res = await askAccount("GET");
  if (res.status === 404 && (await res.json())?.error === "no_account_state") return null;
  if (!res.ok) throw new Error(`The server answered ${res.status}`);
  return AccountState.parse(await res.json());
}

// Replaces the account's copy. Throws when the server did not take it.
export async function sendAccountState(state: AccountState): Promise<void> {
  const res = await askAccount("PUT", state);
  if (!res.ok) throw new Error(`The server answered ${res.status}`);
}
