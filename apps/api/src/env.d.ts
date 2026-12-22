// Worker bindings and variables. Secrets arrive as bindings, never from code.
declare namespace Cloudflare {
  interface GlobalProps {
    mainModule: typeof import("./index.ts");
  }
  interface Env {
    DB: D1Database;
    FILES: R2Bucket;
    AUTH_ENABLED?: string;
    BETTER_AUTH_SECRET?: string;
    BETTER_AUTH_URL?: string;
    APPLE_CLIENT_ID?: string;
    APPLE_CLIENT_SECRET?: string;
    APPLE_APP_BUNDLE_ID?: string;
    GOOGLE_CLIENT_ID?: string;
    GOOGLE_CLIENT_SECRET?: string;
    RESEND_API_KEY?: string;
    MAIL_FROM?: string;
    REVIEW_SIGN_IN_CODE?: string;
    // The phone app's address scheme that sign-in links open. Defaults to sidequest-v2; staging builds share it.
    APP_SCHEME?: string;
    SUPPORT_EMAIL?: string;
    // The website's own address, for links in emails. Without it, it is worked out from the API's workers.dev address.
    WEB_URL?: string;
    // The most weekly emails in one week, sent on one morning. Defaults to 80: sign-in emails share Resend's 100 a day.
    WEEKLY_EMAIL_DAILY_CAP?: string;
    // Event and tour providers. Without a key that source is left off.
    SKIDDLE_API_KEY?: string;
    SKIDDLE_AFFILIATE_TAG?: string;
    VIATOR_API_KEY?: string;
    // Viator's address; the test service is https://api.sandbox.viator.com/partner. Defaults to the live service.
    VIATOR_BASE_URL?: string;
    // Test only: set by vitest.config.ts.
    TEST_MIGRATIONS: import("@cloudflare/vitest-plugin").D1Migration[];
  }
}
