import { AccountState } from "@app/shared";
import { Hono } from "hono";
import type { SignedIn } from "../../auth/auth.ts";

const noStore = { "cache-control": "no-store" };

export type AccountRouteConfig = {
  database: D1Database;
  // The signed-in person for a request's headers, or null. index.ts passes getSession from auth.ts.
  signedIn(headers: Headers): Promise<SignedIn | null>;
};

// A signed-in person's copy of their saved things and choices. The phone merges; the server only keeps it.
export function accountRoute(config: AccountRouteConfig) {
  return new Hono<{ Variables: { userId: string } }>()
    .use("/account/*", async (c, next) => {
      const who = await config.signedIn(c.req.raw.headers);
      if (!who) return c.json({ error: "sign_in_needed" }, 401, noStore);
      c.set("userId", who.userId);
      await next();
    })
    .delete("/account", async (c) => {
      // Deletes the person for good. Sessions, sign-in accounts and the kept copy go with the user row through
      // ON DELETE CASCADE, so the cookie stops working and the same email later starts a new, empty account.
      await config.database.prepare('DELETE FROM "user" WHERE "id" = ?').bind(c.get("userId")).run();
      return c.json({ deleted: true }, 200, noStore);
    })
    .get("/account/state", async (c) => {
      const row = await config.database
        .prepare('SELECT "state" FROM "account_state" WHERE "userId" = ?')
        .bind(c.get("userId"))
        .first<{ state: string }>();
      if (!row) return c.json({ error: "no_account_state" }, 404, noStore);
      return c.body(row.state, 200, { ...noStore, "content-type": "application/json" });
    })
    .put("/account/state", async (c) => {
      const body = await c.req.json<unknown>().catch(() => undefined);
      const parsed = AccountState.safeParse(body);
      if (!parsed.success) return c.json({ error: "bad_account_state" }, 400, noStore);
      const state = JSON.stringify(parsed.data);
      await config.database
        .prepare(
          'INSERT INTO "account_state" ("userId", "state", "updatedAt") VALUES (?, ?, ?) ON CONFLICT ("userId") DO UPDATE SET "state" = excluded."state", "updatedAt" = excluded."updatedAt"',
        )
        .bind(c.get("userId"), state, new Date().toISOString())
        .run();
      return c.body(state, 200, { ...noStore, "content-type": "application/json" });
    });
}
