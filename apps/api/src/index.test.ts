import { createScheduledController } from "cloudflare:test";
import { env, exports } from "cloudflare:workers";
import { afterEach, describe, expect, it, vi } from "vitest";
import recorded from "./features/listings/skiddle.fixture.json";
import worker, { createApp, sendWeekly } from "./index.ts";
import { createFakeMailer } from "./mailer/fake.ts";

describe("worker", () => {
  it("serves /health", async () => {
    const res = await exports.default.fetch("http://localhost/health");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });

  // The bindings here come from wrangler.jsonc, the staging settings. The secret is one of staging's own Worker secrets.
  it("has sign-in switched on in the staging settings", async () => {
    const mailer = createFakeMailer();
    const app = createApp({ ...env, BETTER_AUTH_SECRET: "test-secret-test-secret-test-secret-0000" }, { mailer });
    const session = await app.request("http://localhost/api/auth/get-session");
    expect(session.status).toBe(200);
    expect(await session.json()).toBeNull();
    const asked = await app.request("http://localhost/api/auth/email-otp/send-verification-otp", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost" },
      body: JSON.stringify({ email: "staging@example.com", type: "sign-in" }),
    });
    expect(asked.status).toBe(200);
    expect(mailer.sent).toHaveLength(1);
  });

  it("serves /support with the SUPPORT_EMAIL it is given", async () => {
    const res = await worker.fetch(new Request("http://localhost/support"), {
      ...env,
      SUPPORT_EMAIL: "help@example.org",
    });
    expect(res.status).toBe(200);
    expect(await res.text()).toContain("help@example.org");
  });
});

describe("sign-in through the whole app", () => {
  const on = { ...env, AUTH_ENABLED: "true", BETTER_AUTH_SECRET: "test-secret-test-secret-test-secret-0000" };

  it("sends one email with a link to the open page and a 6-digit code, through the mailer it is given", async () => {
    const mailer = createFakeMailer();
    const app = createApp(on, { mailer });
    const res = await app.request("https://api.example.com/api/auth/email-otp/send-verification-otp", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "https://api.example.com" },
      body: JSON.stringify({ email: "person@example.com", type: "sign-in" }),
    });
    expect(res.status).toBe(200);
    expect(mailer.sent).toHaveLength(1);
    expect(mailer.sent[0]?.text).toMatch(
      /https:\/\/api\.example\.com\/sign-in\/open\?email=person%40example\.com&code=\d{6}/,
    );
  });

  it("opens the app with the APP_SCHEME it is given, else sidequest-v2", async () => {
    const path = "http://localhost/sign-in/open?email=person%40example.com&code=123456";
    expect(await (await createApp(env).request(path)).text()).toContain('href="sidequest-v2://sign-in?');
    const other = await createApp({ ...env, APP_SCHEME: "other-scheme" }).request(path);
    expect(await other.text()).toContain('href="other-scheme://sign-in?');
  });

  it("says sign-in is off while AUTH_ENABLED is not 'true'", async () => {
    const app = createApp({ ...on, AUTH_ENABLED: "false" }, { mailer: createFakeMailer() });
    const session = await app.request("http://localhost/api/auth/get-session");
    expect(session.status).toBe(404);
    expect(await session.json()).toEqual({ error: "sign_in_is_off" });
    const res = await app.request("http://localhost/sign-in/options");
    expect(await res.json()).toEqual({ enabled: false, email: false, apple: false, google: false });
  });

  it("offers email when switched on with a mailer", async () => {
    const res = await createApp(on, { mailer: createFakeMailer() }).request("http://localhost/sign-in/options");
    expect(await res.json()).toMatchObject({ enabled: true, email: true });
  });
});

describe("the Thursday schedule", () => {
  const thursday = new Date("2026-12-24T08:00:00Z");
  const on = { ...env, AUTH_ENABLED: "true", SKIDDLE_API_KEY: "test-key", WEB_URL: "https://example.com" };
  const rows = () => env.DB.prepare('SELECT COUNT(*) AS n FROM "weekly_picks"').first<number>("n");

  // Skiddle answers with its recorded reply; nothing else outside is asked for.
  const fetch = (async (input: RequestInfo | URL) =>
    new URL(String(input)).hostname.endsWith("skiddle.com")
      ? Response.json(recorded)
      : new Response("busy", { status: 503 })) as typeof globalThis.fetch;

  async function someoneWaiting() {
    await env.DB.batch([
      env.DB.prepare('DELETE FROM "user"'),
      env.DB.prepare('DELETE FROM "weekly_picks"'),
      env.DB.prepare(
        `INSERT INTO "user" ("id", "name", "email", "emailVerified") VALUES ('ann', 'Ann', 'ann@example.com', 1)`,
      ),
      env.DB.prepare(
        `INSERT INTO "weekly_email" ("userId", "on", "townSlug", "token", "apiOrigin", "changedAt")
        VALUES ('ann', 1, 'liverpool', 'token-ann', 'https://api.example.com', '2026-12-01T10:00:00.000Z')`,
      ),
    ]);
  }

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("sends the picks of the real provider's reply", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    await someoneWaiting();
    const mailer = createFakeMailer();
    await sendWeekly(on, thursday, { mailer, fetch });
    expect(mailer.sent).toEqual([]);
    await sendWeekly(on, new Date(thursday.getTime() + 120_000), { mailer, fetch });
    expect(mailer.sent.map((one) => one.to)).toEqual(["ann@example.com"]);
    expect(mailer.sent[0]?.text).toContain("Spend Boxing Night with Ebie Isaacs");
  });

  it("does nothing outside the hours, with sign-in off, without a mailer, or once the cap is 0", async () => {
    await someoneWaiting();
    const mailer = createFakeMailer();
    await sendWeekly(on, new Date("2026-12-24T07:58:00Z"), { mailer, fetch });
    await sendWeekly({ ...on, AUTH_ENABLED: "false" }, thursday, { mailer, fetch });
    await sendWeekly({ ...on, WEEKLY_EMAIL_DAILY_CAP: "0" }, thursday, { mailer, fetch });
    await sendWeekly({ ...on, RESEND_API_KEY: undefined }, thursday, { fetch });
    expect(await rows()).toBe(0);
    expect(mailer.sent).toEqual([]);
  });

  it("goes by the time the schedule was due", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    await someoneWaiting();
    // No provider has a key, so there is nothing on and no outside call is made.
    const settings = { ...on, SKIDDLE_API_KEY: undefined, VIATOR_API_KEY: undefined, RESEND_API_KEY: "test-key" };
    await worker.scheduled(createScheduledController({ scheduledTime: new Date("2026-12-24T12:00:00Z") }), settings);
    expect(await rows()).toBe(0);
    await worker.scheduled(createScheduledController({ scheduledTime: thursday }), settings);
    expect(await rows()).toBe(1);
  });
});
