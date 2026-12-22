import { ukTowns, WeeklyEmailChoice, type WeeklyEmailReply } from "@app/shared";
import { Hono } from "hono";
import type { SignedIn } from "../../auth/auth.ts";

const noStore = { "cache-control": "no-store" };
const path = "/account/weekly-email";

export type WeeklyEmailRouteConfig = {
  database: D1Database;
  // The signed-in person for a request's headers, or null. index.ts passes getSession from auth.ts.
  signedIn(headers: Headers): Promise<SignedIn | null>;
};

// 32 random bytes as hex, for the link that turns the email off without signing in.
function newToken(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

// Whether a signed-in person wants the weekly email, and for which town. Nobody is on until they say so.
export function weeklyEmailRoute(config: WeeklyEmailRouteConfig) {
  return new Hono<{ Variables: { userId: string } }>()
    .use(path, async (c, next) => {
      const who = await config.signedIn(c.req.raw.headers);
      if (!who) return c.json({ error: "sign_in_needed" }, 401, noStore);
      c.set("userId", who.userId);
      await next();
    })
    .get(path, async (c) => {
      const row = await config.database
        .prepare('SELECT "on" FROM "weekly_email" WHERE "userId" = ?')
        .bind(c.get("userId"))
        .first<{ on: number }>();
      return c.json({ on: row?.on === 1 } satisfies WeeklyEmailReply, 200, noStore);
    })
    .put(path, async (c) => {
      const parsed = WeeklyEmailChoice.safeParse(await c.req.json<unknown>().catch(() => undefined));
      if (!parsed.success || !ukTowns().some((town) => town.slug === parsed.data.townSlug)) {
        return c.json({ error: "bad_weekly_email" }, 400, noStore);
      }
      const { on, townSlug } = parsed.data;
      // The new token is used only for a first choice: a later change keeps the token and sentWeek already there.
      await config.database
        .prepare(
          'INSERT INTO "weekly_email" ("userId", "on", "townSlug", "token", "apiOrigin", "changedAt") VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT ("userId") DO UPDATE SET "on" = excluded."on", "townSlug" = excluded."townSlug", "apiOrigin" = excluded."apiOrigin", "changedAt" = excluded."changedAt"',
        )
        .bind(c.get("userId"), on ? 1 : 0, townSlug, newToken(), new URL(c.req.url).origin, new Date().toISOString())
        .run();
      return c.json({ on } satisfies WeeklyEmailReply, 200, noStore);
    });
}
