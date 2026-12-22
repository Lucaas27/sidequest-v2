import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { base, on, signedIn } from "../../../test/signed-in.ts";
import { createApp } from "../../index.ts";
import { createFakeMailer } from "../../mailer/fake.ts";

const path = "/account/weekly-email";

type Row = {
  userId: string;
  on: number;
  townSlug: string;
  token: string;
  apiOrigin: string;
  changedAt: string;
  sentWeek: string | null;
};

const rowOf = (email: string) =>
  env.DB.prepare('SELECT w.* FROM "weekly_email" w JOIN "user" u ON u."id" = w."userId" WHERE u."email" = ?')
    .bind(email)
    .first<Row>();

describe("/account/weekly-email", () => {
  it("refuses to read or change the choice without signing in", async () => {
    const before = await env.DB.prepare('SELECT COUNT(*) AS n FROM "weekly_email"').first();
    const app = createApp(on, { mailer: createFakeMailer() });
    const put = {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ on: true, townSlug: "york" }),
    };
    const madeUp = { headers: { cookie: "better-auth.session_token=made-up.value" } };
    for (const init of [undefined, put, madeUp]) {
      const res = await app.request(`${base}${path}`, init);
      expect(res.status).toBe(401);
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(await res.json()).toEqual({ error: "sign_in_needed" });
    }
    expect(await env.DB.prepare('SELECT COUNT(*) AS n FROM "weekly_email"').first()).toEqual(before);
  });

  it("is off for a new account, and reading it keeps nothing", async () => {
    const { call } = await signedIn("weekly-new@example.com");
    const res = await call("GET", path);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual({ on: false });
    expect(await rowOf("weekly-new@example.com")).toBeNull();
  });

  it("remembers turning it on and off, and answers nothing but the choice", async () => {
    const { call } = await signedIn("weekly-switch@example.com");
    for (const choice of [true, false, true]) {
      const put = await call("PUT", path, { on: choice, townSlug: "york" });
      expect(put.status).toBe(200);
      expect(put.headers.get("cache-control")).toBe("no-store");
      expect(await put.json()).toEqual({ on: choice });
      expect(await (await call("GET", path)).json()).toEqual({ on: choice });
    }
  });

  it("keeps the town, the API's address and the time, with one token for good and sentWeek left alone", async () => {
    const email = "weekly-row@example.com";
    const { app, call, cookie } = await signedIn(email);
    const start = new Date().toISOString();
    await call("PUT", path, { on: true, townSlug: "york" });
    const first = await rowOf(email);
    expect(first).toMatchObject({ on: 1, townSlug: "york", apiOrigin: base, sentWeek: null });
    expect(first?.token).toMatch(/^[0-9a-f]{64}$/);
    expect((first?.changedAt ?? "") >= start).toBe(true);

    const old = "2026-01-01T00:00:00.000Z";
    await env.DB.prepare('UPDATE "weekly_email" SET "sentWeek" = ?, "changedAt" = ? WHERE "userId" = ?')
      .bind("2026-W51", old, first?.userId)
      .run();
    const res = await app.request(`http://api.example.com${path}?x=1`, {
      method: "PUT",
      headers: { cookie, "content-type": "application/json" },
      body: JSON.stringify({ on: false, townSlug: "leeds" }),
    });
    expect(res.status).toBe(200);
    const second = await rowOf(email);
    expect(second).toMatchObject({
      on: 0,
      townSlug: "leeds",
      apiOrigin: "http://api.example.com",
      sentWeek: "2026-W51",
      token: first?.token,
    });
    expect((second?.changedAt ?? "") >= start).toBe(true);
  });

  it("refuses a bad choice or an unknown town and keeps what was there", async () => {
    const email = "weekly-bad@example.com";
    const { call } = await signedIn(email);
    await call("PUT", path, { on: true, townSlug: "york" });
    const before = await rowOf(email);
    for (const bad of [
      "not json",
      {},
      { on: false },
      { on: "no", townSlug: "york" },
      { on: false, townSlug: "atlantis" },
    ]) {
      const res = await call("PUT", path, bad);
      expect(res.status).toBe(400);
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(await res.json()).toEqual({ error: "bad_weekly_email" });
    }
    expect(await rowOf(email)).toEqual(before);
  });

  it("keeps each person's choice and token apart", async () => {
    const one = await signedIn("weekly-one@example.com");
    const two = await signedIn("weekly-two@example.com");
    await one.call("PUT", path, { on: true, townSlug: "york" });
    expect(await (await two.call("GET", path)).json()).toEqual({ on: false });
    await two.call("PUT", path, { on: false, townSlug: "bath" });
    expect(await (await one.call("GET", path)).json()).toEqual({ on: true });
    const tokens = [await rowOf("weekly-one@example.com"), await rowOf("weekly-two@example.com")].map((r) => r?.token);
    expect(new Set(tokens).size).toBe(2);
  });

  it("goes when the account is deleted, and the same email starts again with it off", async () => {
    const email = "weekly-leaver@example.com";
    const { call } = await signedIn(email);
    await call("PUT", path, { on: true, townSlug: "york" });
    const userId = (await rowOf(email))?.userId;
    expect(userId).toBeTruthy();
    expect((await call("DELETE", "/account")).status).toBe(200);
    const left = await env.DB.prepare('SELECT COUNT(*) AS n FROM "weekly_email" WHERE "userId" = ?')
      .bind(userId)
      .first();
    expect(left).toEqual({ n: 0 });
    expect((await call("GET", path)).status).toBe(401);

    const again = await signedIn(email);
    expect(await (await again.call("GET", path)).json()).toEqual({ on: false });
  });
});
