import { env } from "cloudflare:workers";
import { expect } from "vitest";
import { createApp } from "../src/index.ts";
import { createFakeMailer } from "../src/mailer/fake.ts";
import { nextAddress } from "./addresses.ts";

export const base = "http://localhost";
// The test Worker's settings with sign-in switched on.
export const on = { ...env, AUTH_ENABLED: "true", BETTER_AUTH_SECRET: "test-secret-test-secret-test-secret-0000" };

// Signs in the real way: ask for a code, read it from the fake mailer, send it back, keep the session cookie.
export async function signedIn(email: string) {
  const mailer = createFakeMailer();
  const app = createApp(on, { mailer });
  // Each sign-in is a different person somewhere else, so the limit on sign-in requests never counts them together.
  const address = nextAddress();
  const post = (path: string, body: object) =>
    app.request(`${base}${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: base, "cf-connecting-ip": address },
      body: JSON.stringify(body),
    });
  expect((await post("/api/auth/email-otp/send-verification-otp", { email, type: "sign-in" })).status).toBe(200);
  const code = mailer.sent[0]?.text.match(/\b(\d{6})\b/)?.[1] ?? "";
  const res = await post("/api/auth/sign-in/email-otp", { email, otp: code });
  expect(res.status).toBe(200);
  const cookie = res.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
  const call = (method: string, path: string, body?: unknown) =>
    app.request(`${base}${path}`, {
      method,
      headers: { cookie, ...(body === undefined ? {} : { "content-type": "application/json" }) },
      body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
    });
  const ask = (method: string, body?: unknown) => call(method, "/account/state", body);
  return { app, ask, call, cookie };
}
