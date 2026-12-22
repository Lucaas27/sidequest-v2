// The only file that imports Better Auth. Everything else talks to this module.

import { signInPageUrl, tooManyEmailsToday } from "@app/shared";
import { expo } from "@better-auth/expo";
import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware, getIP, isAPIError } from "better-auth/api";
import { emailOTP } from "better-auth/plugins";
import type { Mailer } from "../mailer/mailer.ts";

// Apple's reviewer signs in with this address.
export const reviewerEmail = "app-review@example.com";

// Better Auth counts wrong tries per emailed code and starts again with each new code. The reviewer's code is the same
// every time, so the reviewer address gets one count of its own per code value, and the fixed code stops here.
export const reviewerWrongTries = 10;

// The routes that take a code for an address. A wrong code on any of them counts.
const codeRoutes = new Set([
  "/sign-in/email-otp",
  "/email-otp/check-verification-otp",
  "/email-otp/verify-email",
  "/email-otp/reset-password",
]);

// The limits for one client address, counted per route. The window (in seconds) starts again with each request that is
// answered, so an address that reached the limit waits this long after its last one. People on one mobile network can
// share an address, so these leave room for more than one person.
const sendingLimit = { window: 10 * 60, max: 5 };
// The most codes emailed for one client address in one UTC day. Resend allows 100 emails a day and the weekly email can
// use 80 of them, so this stays under the 20 left: one address alone cannot stop everyone else from signing in.
const dailyEmails = 15;
const tryingLimit = { window: 10 * 60, max: 10 };
const sendingRoute = "/email-otp/send-verification-otp";
const signInLimits = {
  [sendingRoute]: sendingLimit,
  ...Object.fromEntries([...codeRoutes].map((path) => [path, tryingLimit])),
};
// These email a code too, for passwords this app does not have. Each would add its own count to an address's emails.
const unusedRoutes = ["/email-otp/request-password-reset", "/forget-password/email-otp"];

// Rotating BETTER_AUTH_SECRET resets the tries for the current code; fine, since only the owner can rotate it.
// Keyed with the auth secret, so a reader of the database cannot reverse a 6-digit code from its key.
async function codeKeyFor(secret: string, code: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(code));
  return [...new Uint8Array(mac)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

// Counts one more emailed code for this address today, or says no when it already had them all. One statement checks and
// counts, so requests sent at the same moment cannot pass together. Counts of earlier days go at the same time.
async function countEmailedCode(db: D1Database, address: string, now: Date): Promise<boolean> {
  const day = now.toISOString().slice(0, 10);
  const [, counted] = await db.batch([
    db.prepare('DELETE FROM "emailed_code_days" WHERE "day" < ?').bind(day),
    db
      .prepare(
        'INSERT INTO "emailed_code_days" ("day", "address", "count") VALUES (?, ?, 1) ON CONFLICT ("day", "address") DO UPDATE SET "count" = "count" + 1 WHERE "count" < ? RETURNING "count"',
      )
      .bind(day, address, dailyEmails),
  ]);
  return counted?.results.length === 1;
}

export const defaultAppScheme = "sidequest-v2";

// Who is signed in, as far as the rest of the app needs to know.
export type SignedIn = { userId: string };

export type Auth = {
  handler(request: Request): Promise<Response>;
  // The person behind the session in these headers (cookie or bearer token), or null.
  getSession(headers: Headers): Promise<SignedIn | null>;
};

// The signed-in person for a request, or null. Routes call this and never touch Better Auth.
export function getSession(auth: Auth, headers: Headers): Promise<SignedIn | null> {
  return auth.getSession(headers);
}

type Credentials = { clientId?: string; clientSecret?: string };

export type AuthOptions = {
  enabled: boolean;
  mailer: Mailer;
  // The rest is only read when enabled, and comes from Worker bindings.
  database?: D1Database;
  secret?: string;
  baseURL?: string;
  apple?: Credentials & { appBundleIdentifier?: string };
  google?: Credentials;
  reviewCode?: string;
  // The phone app's own address scheme, trusted as an origin. Defaults to sidequest-v2.
  appScheme?: string;
};

function signInIsOff(): Auth {
  return {
    async handler() {
      return Response.json({ error: "sign_in_is_off" }, { status: 404 });
    },
    async getSession() {
      return null;
    },
  };
}

// The phone apps' own bundle ids, live and staging. A token Apple makes on the phone names one of them as its audience.
export const appBundleIds = ["co.uk.sidequest", "co.uk.sidequest.staging"];

// Every audience an Apple token may carry: the given bundle id, both app bundle ids and the client id (web sign-in).
export function appleAudience(apple: { clientId: string; appBundleIdentifier?: string }): string[] {
  const all = [apple.appBundleIdentifier, ...appBundleIds, apple.clientId];
  return [...new Set(all.filter((id): id is string => Boolean(id)))];
}

// A provider is on once its client id is set. The secret is only needed for the web flow, not for a phone's idToken.
function provider<T extends Credentials>(credentials: T | undefined) {
  const clientId = credentials?.clientId;
  return clientId ? { ...credentials, clientId } : undefined;
}

export function createAuth(options: AuthOptions): Auth {
  // Without a secret Better Auth would sign sessions with a default anyone can read.
  if (!options.enabled || !options.secret) return signInIsOff();
  const appleOn = provider(options.apple);
  const apple = appleOn && { ...appleOn, audience: appleAudience(appleOn) };
  const google = provider(options.google);
  // The code exists only while a review is pending, and the account holds only
  // sample data. Anything but six digits is ignored, so a bad value cannot open it.
  // Each Worker request makes its own instance, so the flag below is never shared between requests.
  const reviewCode = options.reviewCode && /^\d{6}$/.test(options.reviewCode) ? options.reviewCode : undefined;
  const isReviewer = (email: string) => reviewCode !== undefined && email.toLowerCase() === reviewerEmail;
  const db = options.database;
  const codeKey = reviewCode ? codeKeyFor(options.secret, reviewCode) : undefined;
  const wrongTries = async () => {
    if (!db || !codeKey) return 0;
    const found = await db
      .prepare('SELECT "tries" FROM "reviewer_code_tries" WHERE "codeHash" = ?')
      .bind(await codeKey)
      .first<{ tries: number }>();
    return found?.tries ?? 0;
  };
  // Set by the hook below before a code is made, because generating one cannot wait for the database.
  let fixedCodeOff = false;
  const appScheme = options.appScheme ?? defaultAppScheme;
  const instance = betterAuth({
    database: options.database,
    secret: options.secret,
    baseURL: options.baseURL,
    // No passwords: people sign in with Apple, Google or an emailed code.
    emailAndPassword: { enabled: false },
    socialProviders: { ...(apple && { apple }), ...(google && { google }) },
    trustedOrigins: ["https://appleid.apple.com", `${appScheme}://`, `${appScheme}://*`],
    disabledPaths: unusedRoutes,
    // Better Auth only limits by itself when NODE_ENV is "production", which a Worker does not set. The count is in the
    // database because each request can land on another copy of the Worker.
    rateLimit: { enabled: true, storage: "database", customRules: signInLimits },
    // Cloudflare sets this header itself, so a client cannot choose its own address.
    advanced: { ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] } },
    hooks: {
      // Runs after the limits above, so a request they refuse is not counted for the day.
      before: createAuthMiddleware(async (ctx) => {
        const email = (ctx.body as { email?: unknown } | undefined)?.email;
        if (typeof email !== "string" || !ctx.path?.includes("otp")) return;
        if (!isReviewer(email)) {
          if (!db || !ctx.request || ctx.path !== sendingRoute) return;
          // The address as Better Auth's own limit reads it, with one home's IPv6 addresses taken together. Requests
          // without one share a count there, and here too.
          const address = getIP(ctx.request, ctx.context.options) ?? "unknown";
          if (await countEmailedCode(db, address, new Date())) return;
          throw new APIError("TOO_MANY_REQUESTS", {
            code: tooManyEmailsToday,
            message: "Too many sign-in emails today.",
          });
        }
        // Once the cap is reached the fixed code neither signs in nor is handed out again.
        fixedCodeOff = (await wrongTries()) >= reviewerWrongTries;
        if (fixedCodeOff && codeRoutes.has(ctx.path)) {
          throw new APIError("TOO_MANY_REQUESTS", { message: "Too many wrong codes." });
        }
      }),
      after: createAuthMiddleware(async (ctx) => {
        const email = (ctx.body as { email?: unknown } | undefined)?.email;
        if (typeof email !== "string" || !isReviewer(email) || !codeRoutes.has(ctx.path ?? "")) return;
        if (!db || !codeKey || !isAPIError(ctx.context.returned)) return;
        await db
          .prepare(
            'INSERT INTO "reviewer_code_tries" ("codeHash", "tries") VALUES (?, 1) ON CONFLICT ("codeHash") DO UPDATE SET "tries" = "tries" + 1',
          )
          .bind(await codeKey)
          .run();
      }),
    },
    plugins: [
      emailOTP({
        otpLength: 6,
        generateOTP({ email }) {
          return reviewCode && isReviewer(email) && !fixedCodeOff ? reviewCode : undefined;
        },
        async sendVerificationOTP({ email, otp }, ctx) {
          if (isReviewer(email)) return;
          // The link goes back to the address that was asked, so staging mails staging links.
          const origin = ctx?.request ? new URL(ctx.request.url).origin : new URL(options.baseURL ?? "").origin;
          const link = signInPageUrl(origin, { email, code: otp });
          await options.mailer.send({
            to: email,
            subject: "Sign in to Sidequest",
            text: [
              "Tap this link on your phone to sign in to Sidequest:",
              link,
              "",
              `Or type this code in the app: ${otp}`,
              "",
              "The link and code work for 5 minutes. If you did not ask to sign in, you can ignore this email.",
            ].join("\n"),
          });
        },
      }),
      expo(),
    ],
  });
  return {
    handler: (request) => instance.handler(request),
    async getSession(headers) {
      const found = await instance.api.getSession({ headers });
      return found ? { userId: found.user.id } : null;
    },
  };
}
