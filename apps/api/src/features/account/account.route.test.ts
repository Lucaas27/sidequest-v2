import { env } from "cloudflare:workers";
import { AccountState, accountStateFromPhone, defaultPhoneState, sampleListings, sampleNow } from "@app/shared";
import { describe, expect, it } from "vitest";
import { createApp } from "../../index.ts";
import { createFakeMailer } from "../../mailer/fake.ts";

const base = "http://localhost";
const on = { ...env, AUTH_ENABLED: "true", BETTER_AUTH_SECRET: "test-secret-test-secret-test-secret-0000" };

// Signs in the real way: ask for a code, read it from the fake mailer, send it back, keep the session cookie.
async function signedIn(email: string) {
  const mailer = createFakeMailer();
  const app = createApp(on, { mailer });
  const post = (path: string, body: object) =>
    app.request(`${base}${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: base },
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

const [a, b] = sampleListings();
const copy = accountStateFromPhone(
  { ...defaultPhoneState(), savedIds: [a?.id ?? "", b?.id ?? ""], townSlug: "york", townPicked: true },
  sampleListings(),
  sampleNow,
);

describe("/account/state", () => {
  it("refuses to read or save the copy without signing in", async () => {
    const app = createApp(on, { mailer: createFakeMailer() });
    expect((await app.request(`${base}/account/state`)).status).toBe(401);
    const put = await app.request(`${base}/account/state`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(copy),
    });
    expect(put.status).toBe(401);
    expect(await put.json()).toEqual({ error: "sign_in_needed" });
  });

  it("refuses a made-up session cookie", async () => {
    const app = createApp(on, { mailer: createFakeMailer() });
    const res = await app.request(`${base}/account/state`, {
      headers: { cookie: "better-auth.session_token=made-up.value" },
    });
    expect(res.status).toBe(401);
  });

  it("refuses while sign-in is switched off", async () => {
    const res = await createApp(env).request(`${base}/account/state`);
    expect(res.status).toBe(401);
  });

  it("answers 404 when nothing is kept yet", async () => {
    const { ask } = await signedIn("new-person@example.com");
    const res = await ask("GET");
    expect(res.status).toBe(404);
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("saves a signed-in person's copy and reads the same thing back, and a later save replaces it", async () => {
    const { ask } = await signedIn("saver@example.com");
    const put = await ask("PUT", copy);
    expect(put.status).toBe(200);
    expect(AccountState.parse(await put.json())).toEqual(copy);
    const got = await ask("GET");
    expect(got.status).toBe(200);
    expect(got.headers.get("cache-control")).toBe("no-store");
    expect(await got.json()).toEqual(copy);

    const changed = { ...copy, savedIds: [], saved: [], weeklyEmail: false };
    expect((await ask("PUT", changed)).status).toBe(200);
    expect(await (await ask("GET")).json()).toEqual(changed);
  });

  it("keeps each person's copy apart", async () => {
    const one = await signedIn("one@example.com");
    const two = await signedIn("two@example.com");
    await one.ask("PUT", copy);
    expect((await two.ask("GET")).status).toBe(404);
  });

  it("refuses a badly shaped copy and keeps what was there", async () => {
    const { ask } = await signedIn("shaper@example.com");
    await ask("PUT", copy);
    for (const bad of ["not json", { ...copy, savedIds: "x" }, { ...copy, reminderHours: -1 }, {}]) {
      const res = await ask("PUT", bad);
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: "bad_account_state" });
    }
    expect(await (await ask("GET")).json()).toEqual(copy);
  });

  it("removes the kept copy when the person is deleted", async () => {
    const { ask } = await signedIn("leaver@example.com");
    await ask("PUT", copy);
    await env.DB.prepare('DELETE FROM "user" WHERE "email" = ?').bind("leaver@example.com").run();
    const left = await env.DB.prepare(
      'SELECT COUNT(*) AS n FROM "account_state" WHERE "userId" NOT IN (SELECT "id" FROM "user")',
    ).first<{ n: number }>();
    expect(left?.n).toBe(0);
  });
});

describe("DELETE /account", () => {
  const userId = async (email: string) =>
    (await env.DB.prepare('SELECT "id" FROM "user" WHERE "email" = ?').bind(email).first<{ id: string }>())?.id;
  const count = async (table: string, email: string) =>
    (
      await env.DB.prepare(
        `SELECT COUNT(*) AS n FROM "${table}" WHERE "userId" IN (SELECT "id" FROM "user" WHERE "email" = ?)`,
      )
        .bind(email)
        .first<{ n: number }>()
    )?.n;

  it("refuses without signing in", async () => {
    const app = createApp(on, { mailer: createFakeMailer() });
    const res = await app.request(`${base}/account`, { method: "DELETE" });
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "sign_in_needed" });
  });

  it("removes the person, signs them out and drops their kept copy", async () => {
    const email = "deleter@example.com";
    const { ask, call, app, cookie } = await signedIn(email);
    expect((await ask("PUT", copy)).status).toBe(200);
    const id = (await userId(email)) ?? "";
    expect(id).toBeTruthy();

    const res = await call("DELETE", "/account");
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual({ deleted: true });

    expect(await ask("GET")).toHaveProperty("status", 401);
    const session = await app.request(`${base}/api/auth/get-session`, { headers: { cookie } });
    expect(await session.json()).toBeNull();
    for (const table of ["user", "session", "account", "account_state"]) {
      const column = table === "user" ? "id" : "userId";
      const left = await env.DB.prepare(`SELECT COUNT(*) AS n FROM "${table}" WHERE "${column}" = ?`)
        .bind(id)
        .first<{ n: number }>();
      expect([table, left?.n]).toEqual([table, 0]);
    }
    // A second delete with the old cookie is refused: the session is gone.
    expect((await call("DELETE", "/account")).status).toBe(401);
  });

  it("lets the same email sign up again as a new, empty account", async () => {
    const email = "comeback@example.com";
    const first = await signedIn(email);
    await first.ask("PUT", copy);
    const oldId = await userId(email);
    expect((await first.call("DELETE", "/account")).status).toBe(200);

    const again = await signedIn(email);
    expect((await again.ask("GET")).status).toBe(404);
    const newId = await userId(email);
    expect(newId).toBeTruthy();
    expect(newId).not.toBe(oldId);
    expect(await count("account_state", email)).toBe(0);
  });

  it("leaves other people alone", async () => {
    const stay = await signedIn("stayer@example.com");
    await stay.ask("PUT", copy);
    const go = await signedIn("goer@example.com");
    expect((await go.call("DELETE", "/account")).status).toBe(200);
    expect(await (await stay.ask("GET")).json()).toEqual(copy);
  });
});
