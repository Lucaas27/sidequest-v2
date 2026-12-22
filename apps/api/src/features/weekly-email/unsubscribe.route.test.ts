import { env } from "cloudflare:workers";
import { unsubscribeUrl } from "@app/shared";
import { describe, expect, it } from "vitest";
import { base, on, signedIn } from "../../../test/signed-in.ts";
import { createApp } from "../../index.ts";
import { createFakeMailer } from "../../mailer/fake.ts";

const choice = "/account/weekly-email";
const old = "2026-01-01T00:00:00.000Z";

type Row = { on: number; token: string; changedAt: string; townSlug: string };

const rowOf = async (email: string) => {
  const row = await env.DB.prepare(
    'SELECT w.* FROM "weekly_email" w JOIN "user" u ON u."id" = w."userId" WHERE u."email" = ?',
  )
    .bind(email)
    .first<Row>();
  if (!row) throw new Error(`no weekly_email row for ${email}`);
  return row;
};

// Someone with the weekly email on since long ago, and the link their emails carry.
async function subscriber(email: string) {
  const { call } = await signedIn(email);
  expect((await call("PUT", choice, { on: true, townSlug: "york" })).status).toBe(200);
  const { token } = await rowOf(email);
  await env.DB.prepare('UPDATE "weekly_email" SET "changedAt" = ? WHERE "token" = ?').bind(old, token).run();
  return { call, token, link: unsubscribeUrl(base, token) };
}

// A visitor with no cookie and no session.
const visit = (link: string, init?: RequestInit) => createApp(on, { mailer: createFakeMailer() }).request(link, init);

const oneClick = {
  method: "POST",
  headers: { "content-type": "application/x-www-form-urlencoded" },
  body: "List-Unsubscribe=One-Click",
};

function expectPrivatePage(res: Response) {
  expect(res.headers.get("content-type")).toContain("text/html");
  expect(res.headers.get("cache-control")).toBe("no-store");
  expect(res.headers.get("referrer-policy")).toBe("no-referrer");
  expect(res.headers.get("x-robots-tag")).toBe("noindex");
}

describe("/weekly-email/unsubscribe", () => {
  it("shows a page on GET that posts itself, with a button, and changes nothing", async () => {
    const email = "unsubscribe-get@example.com";
    const { call, link, token } = await subscriber(email);
    const before = await rowOf(email);
    const res = await visit(link);
    expect(res.status).toBe(200);
    expectPrivatePage(res);
    const html = await res.text();
    // No action: the form goes back to the page's own address, which already holds the token.
    expect(html).toContain('<form method="post">');
    expect(html).toContain('<button type="submit">Unsubscribe</button>');
    expect(html).toContain("<script>document.forms[0].submit()</script>");
    expect(html).not.toContain(token);
    expect((await visit(link, { method: "HEAD" })).status).toBe(200);
    expect(await rowOf(email)).toEqual(before);
    expect(await (await call("GET", choice)).json()).toEqual({ on: true });
  });

  it("turns the email off on POST without signing in, and a second POST answers the same", async () => {
    const email = "unsubscribe-post@example.com";
    const { call, link } = await subscriber(email);
    const before = await rowOf(email);
    const start = new Date().toISOString();
    const first = await visit(link, { method: "POST" });
    expect(first.status).toBe(200);
    expectPrivatePage(first);
    const html = await first.text();
    expect(html).toContain("You’re unsubscribed");
    expect(html).toContain("turn it on again in Profile");
    expect(html).not.toContain("<form");
    const after = await rowOf(email);
    expect(after).toEqual({ ...before, on: 0, changedAt: after.changedAt });
    expect(after.changedAt >= start).toBe(true);
    expect(await (await call("GET", choice)).json()).toEqual({ on: false });

    const second = await visit(link, { method: "POST" });
    expect(second.status).toBe(200);
    expect(await second.text()).toBe(html);
    // Already off, so the time it was turned off stays.
    expect(await rowOf(email)).toEqual(after);
  });

  it("accepts the one-click form that mail apps send", async () => {
    const { call, link } = await subscriber("unsubscribe-one-click@example.com");
    expect((await visit(link, oneClick)).status).toBe(200);
    expect(await (await call("GET", choice)).json()).toEqual({ on: false });
  });

  it("answers an unknown token like a real one, and leaves everyone else's email on", async () => {
    const { call, link } = await subscriber("unsubscribe-other@example.com");
    const unknown = await visit(unsubscribeUrl(base, "0".repeat(64)), oneClick);
    expect(unknown.status).toBe(200);
    const html = await unknown.text();
    expect(await (await call("GET", choice)).json()).toEqual({ on: true });
    expect(html).toBe(await (await visit(link, oneClick)).text());
  });

  it("answers 400 with a plain page when the token is missing", async () => {
    const { call } = await subscriber("unsubscribe-missing@example.com");
    for (const query of ["", "?token="]) {
      for (const init of [undefined, oneClick]) {
        const res = await visit(`${base}/weekly-email/unsubscribe${query}`, init);
        expect(res.status).toBe(400);
        expectPrivatePage(res);
        const html = await res.text();
        expect(html).toContain("This unsubscribe link does not work");
        expect(html).not.toContain("<form");
        expect(html).not.toContain("<script");
      }
    }
    expect(await (await call("GET", choice)).json()).toEqual({ on: true });
  });
});
