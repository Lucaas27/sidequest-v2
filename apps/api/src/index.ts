import { Hono } from "hono";
import { type Auth, type AuthOptions, createAuth, defaultAppScheme, getSession } from "./auth/auth.ts";
import { accountRoute } from "./features/account/account.route.ts";
import { errorsRoute } from "./features/errors/errors.route.ts";
import { healthRoute } from "./features/health/health.route.ts";
import { listingsRoute } from "./features/listings/listings.route.ts";
import { pagesRoute } from "./features/pages/pages.route.ts";
import { signInOptions } from "./features/sign-in/sign-in.logic.ts";
import { signInRoute } from "./features/sign-in/sign-in.route.ts";
import { unsubscribeRoute } from "./features/weekly-email/unsubscribe.route.ts";
import { weeklyEmailRoute } from "./features/weekly-email/weekly-email.route.ts";
import type { Mailer } from "./mailer/mailer.ts";
import { createResendMailer } from "./mailer/resend.ts";

function mailerFor(env: Cloudflare.Env): Mailer | undefined {
  if (env.RESEND_API_KEY) return createResendMailer(env.RESEND_API_KEY, undefined, env.MAIL_FROM);
  return undefined;
}

const noMailer: Mailer = {
  async send() {
    throw new Error("mailer_not_configured");
  },
  async sendMany() {
    return { outcome: "refused", status: null };
  },
};

export type AppOptions = {
  // Used for every call to an outside service. Tests hand in a stand-in.
  fetch?: typeof globalThis.fetch;
  // Sends the sign-in emails. Tests hand in createFakeMailer(); otherwise Resend when RESEND_API_KEY is set.
  mailer?: Mailer;
};

export function createApp(env: Cloudflare.Env, options: AppOptions = {}) {
  const outsideFetch = options.fetch ?? ((input, init) => fetch(input, init));
  const mailer = options.mailer ?? mailerFor(env);
  const appScheme = env.APP_SCHEME || defaultAppScheme;
  // Switched off unless AUTH_ENABLED is exactly "true".
  const authOptions: AuthOptions = {
    enabled: env.AUTH_ENABLED === "true",
    mailer: mailer ?? noMailer,
    appScheme,
    database: env.DB,
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    apple: {
      clientId: env.APPLE_CLIENT_ID,
      clientSecret: env.APPLE_CLIENT_SECRET,
      appBundleIdentifier: env.APPLE_APP_BUNDLE_ID,
    },
    google: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET },
    reviewCode: env.REVIEW_SIGN_IN_CODE,
  };
  // Made on first use: most requests, such as /listings and /health, never ask who is signed in.
  let made: Auth | undefined;
  const auth = () => {
    made ??= createAuth(authOptions);
    return made;
  };
  const signedIn = (headers: Headers) => getSession(auth(), headers);
  return (
    new Hono()
      .route("/", healthRoute)
      .route("/", errorsRoute)
      .route("/", pagesRoute)
      .route("/", signInRoute({ scheme: appScheme, options: signInOptions(env, mailer !== undefined) }))
      .route(
        "/",
        listingsRoute({
          key: env.SKIDDLE_API_KEY,
          affiliateTag: env.SKIDDLE_AFFILIATE_TAG ?? "",
          viator: { key: env.VIATOR_API_KEY, baseUrl: env.VIATOR_BASE_URL ?? "https://api.viator.com/partner" },
          fetch: outsideFetch,
          // The browser types also loaded here do not know Cloudflare's default cache.
          cache: (caches as unknown as { default: Cache }).default,
          now: () => new Date(),
        }),
      )
      .route("/", unsubscribeRoute({ database: env.DB }))
      // Before accountRoute, whose own check covers every /account address and would look the person up twice.
      .route("/", weeklyEmailRoute({ database: env.DB, signedIn }))
      .route("/", accountRoute({ database: env.DB, signedIn }))
      .all("/api/auth/*", (c) => auth().handler(c.req.raw))
  );
}

export default {
  fetch(request: Request, env: Cloudflare.Env): Response | Promise<Response> {
    return createApp(env).fetch(request, env);
  },
};
