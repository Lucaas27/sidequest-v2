import { env } from "cloudflare:workers";
import { type Listing, type ListingsQuery, type ListingsReply, sampleListings, ukTowns } from "@app/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { signedIn } from "../../../test/signed-in.ts";
import { reviewerEmail } from "../../auth/auth.ts";
import { createFakeMailer, type FakeMailer } from "../../mailer/fake.ts";
import { runWeeklyEmail } from "./run.ts";

const week = "2026-12-17";
const lastWeek = "2026-12-10";
const api = "https://sidequest-v2-api-staging.someone.workers.dev";

// A moment on the Thursday morning, in UK time.
const at = (time: string) => new Date(`${week}T${time}:00Z`);

type Person = {
  town?: string;
  on?: boolean;
  verified?: boolean;
  sentWeek?: string | null;
  email?: string;
  apiOrigin?: string;
  changedAt?: string;
  // The kept copy of the phone's choices, as text.
  account?: string;
};

async function person(id: string, more: Person = {}) {
  const { town = "leeds", on = true, verified = true, sentWeek = null, email = `${id}@example.com` } = more;
  await env.DB.batch([
    env.DB.prepare('INSERT INTO "user" ("id", "name", "email", "emailVerified") VALUES (?, ?, ?, ?)').bind(
      id,
      id,
      email,
      verified ? 1 : 0,
    ),
    env.DB.prepare(
      'INSERT INTO "weekly_email" ("userId", "on", "townSlug", "token", "apiOrigin", "changedAt", "sentWeek") VALUES (?, ?, ?, ?, ?, ?, ?)',
    ).bind(
      id,
      on ? 1 : 0,
      town,
      `token-${id}`,
      more.apiOrigin ?? api,
      more.changedAt ?? "2026-12-01T10:00:00.000Z",
      sentWeek,
    ),
  ]);
  if (more.account !== undefined) {
    await env.DB.prepare('INSERT INTO "account_state" ("userId", "state", "updatedAt") VALUES (?, ?, ?)')
      .bind(id, more.account, "2026-12-01T10:00:00.000Z")
      .run();
  }
}

const picked = (townSlug: unknown, townPicked: unknown = true) => JSON.stringify({ townSlug, townPicked });

// What the providers give for a town: one thing on the Friday, at the town's centre.
type Answer = "one" | "nothing" | "failed" | "throws" | "one and failed";
const answers = new Map<string, Answer>();
const asked: string[] = [];
let friday = "2026-12-18";

async function listingsNear(query: ListingsQuery): Promise<ListingsReply> {
  const town = ukTowns().find((one) => one.lat === query.lat && one.lng === query.lng);
  if (!town || query.km !== 25) throw new Error("asked for the wrong place");
  asked.push(town.slug);
  const answer = answers.get(town.slug) ?? "one";
  if (answer === "throws") throw new Error("no answer");
  const offset = friday.includes("-07-") ? "+01:00" : "+00:00";
  const thing: Listing = {
    ...(sampleListings()[0] as Listing),
    id: `skiddle-${town.slug}`,
    title: `Friday night in ${town.name}`,
    start: `${friday}T20:00:00${offset}`,
    end: null,
    dateConfirmed: true,
    recurring: null,
    lat: town.lat,
    lng: town.lng,
  };
  return {
    listings: answer.startsWith("one") ? [thing] : [],
    fetchedAt: `${friday}T08:00:00${offset}`,
    sources: { skiddle: "ok", viator: answer.endsWith("failed") ? "failed" : "ok" },
  };
}

let mailer: FakeMailer;
let logged: string[];

const run = (now: Date, more: { dailyCap?: number; webUrl?: string; mailer?: FakeMailer } = {}) =>
  runWeeklyEmail({ database: env.DB, mailer, listingsNear, now, dailyCap: 80, ...more });

// Runs every 2 minutes, as the schedule does, from one time to another.
async function morning(from: string, to: string, more?: Parameters<typeof run>[1]) {
  for (let time = at(from).getTime(); time <= at(to).getTime(); time += 2 * 60_000) await run(new Date(time), more);
}

const sentTo = () => mailer.sent.map((message) => message.to.replace("@example.com", "")).sort();
const markedWeek = async (id: string) =>
  (await env.DB.prepare('SELECT "sentWeek" FROM "weekly_email" WHERE "userId" = ?').bind(id).first("sentWeek")) as
    | string
    | null;
const townRow = (town: string) =>
  env.DB.prepare('SELECT * FROM "weekly_picks" WHERE "week" = ? AND "townSlug" = ?')
    .bind(week, town)
    .first<{ picks: string | null; madeAt: string | null; triedAt: string; tries: number }>();

beforeEach(async () => {
  await env.DB.batch([env.DB.prepare('DELETE FROM "user"'), env.DB.prepare('DELETE FROM "weekly_picks"')]);
  answers.clear();
  asked.length = 0;
  friday = "2026-12-18";
  mailer = createFakeMailer();
  logged = [];
  vi.spyOn(console, "log").mockImplementation((line: string) => void logged.push(line));
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("a Thursday morning", () => {
  it("prepares a town's picks in one run and sends them in the next", async () => {
    await person("ann", { sentWeek: lastWeek });
    await run(at("08:00"));
    expect(mailer.batches).toEqual([]);
    expect(await townRow("leeds")).toMatchObject({ madeAt: at("08:00").toISOString(), tries: 0 });
    expect(await markedWeek("ann")).toBe(lastWeek);

    await run(at("08:02"));
    expect(sentTo()).toEqual(["ann"]);
    expect(mailer.sent[0]).toMatchObject({ subject: "What’s on in Leeds this weekend", to: "ann@example.com" });
    expect(mailer.sent[0]?.text).toContain("Friday night in Leeds");
    // Worked out from the API's own address, and the person's own link to stop the email.
    expect(mailer.sent[0]?.text).toContain(
      "https://sidequest-v2-web-staging.someone.workers.dev/whats-on/leeds/skiddle-leeds",
    );
    expect(mailer.sent[0]?.headers?.["List-Unsubscribe"]).toContain("token=token-ann");
    expect(await markedWeek("ann")).toBe(week);
    expect(await townRow("leeds")).toMatchObject({ triedAt: at("08:02").toISOString(), tries: 0 });
  });

  it.each([
    ["winter", "2026-12-17", "2026-12-18", "07:58", "08:00"],
    ["summer", "2026-07-16", "2026-07-17", "06:58", "07:00"],
  ])("starts at 8am UK time in %s", async (_season, thursday, nextDay, early, eight) => {
    friday = nextDay;
    await person("ann");
    await run(new Date(`${thursday}T${early}:00Z`));
    expect(asked).toEqual([]);
    await run(new Date(`${thursday}T${eight}:00Z`));
    expect(asked).toEqual(["leeds"]);
    await run(new Date(`${thursday}T${eight.replace(":00", ":02")}:00Z`));
    expect(sentTo()).toEqual(["ann"]);
    expect(await markedWeek("ann")).toBe(thursday);
  });

  it("sends each person their own town's picks, once, however often it runs", async () => {
    await person("ann");
    await person("bob");
    await person("cat", { town: "york" });
    await morning("08:00", "11:58");
    expect(sentTo()).toEqual(["ann", "bob", "cat"]);
    expect(mailer.sent.find((one) => one.to.startsWith("cat"))?.subject).toBe("What’s on in York this weekend");
    expect(asked).toEqual(["leeds", "york"]);
    expect(mailer.batches).toHaveLength(2);
  });

  it("sends again the week after", async () => {
    await person("ann", { sentWeek: week });
    friday = "2026-12-25";
    await run(new Date("2026-12-24T08:00:00Z"));
    await run(new Date("2026-12-24T08:02:00Z"));
    expect(sentTo()).toEqual(["ann"]);
  });

  it("leaves out people who are off, not verified or already sent to, and the reviewer", async () => {
    await person("off", { on: false });
    await person("unverified", { verified: false });
    await person("done", { sentWeek: week });
    await person("reviewer", { email: reviewerEmail });
    await morning("08:00", "08:10");
    expect(asked).toEqual([]);
    expect(mailer.batches).toEqual([]);
  });

  it("goes by the town picked in the app, else the one kept with the email", async () => {
    await person("picked", { account: picked("york") });
    await person("not-picked", { account: picked("york", false) });
    await person("no-copy");
    await person("broken", { account: "{not json" });
    await person("odd", { account: picked(7) });
    await person("odd-picked", { account: picked("york", 1) });
    await person("unknown", { account: picked("atlantis") });
    await morning("08:00", "08:10");
    const york = mailer.sent.filter((one) => one.subject.includes("York")).map((one) => one.to);
    expect(york).toEqual(["picked@example.com"]);
    expect(sentTo()).toEqual(["broken", "no-copy", "not-picked", "odd", "odd-picked", "picked", "unknown"]);
  });

  it("sends nothing for a town with nothing on, and does not ask again", async () => {
    answers.set("leeds", "nothing");
    await person("ann");
    await morning("08:00", "09:00");
    expect(asked).toEqual(["leeds"]);
    expect(await townRow("leeds")).toMatchObject({ picks: "[]", tries: 0 });
    expect(mailer.batches).toEqual([]);
    expect(await markedWeek("ann")).toBeNull();
  });

  it("uses what it has when only one provider failed", async () => {
    answers.set("leeds", "one and failed");
    await person("ann");
    await morning("08:00", "08:02");
    expect(sentTo()).toEqual(["ann"]);
  });

  it("stops at the cap, takes those waiting longest first, and prepares nothing more", async () => {
    await person("done", { sentWeek: week });
    await person("last-week", { sentWeek: lastWeek });
    await person("last-month", { sentWeek: "2026-11-19" });
    await person("cat", { town: "york" });
    await morning("08:00", "08:20", { dailyCap: 2 });
    expect(sentTo()).toEqual(["last-month"]);
    asked.length = 0;
    await person("dan", { town: "hull" });
    await morning("08:22", "08:40", { dailyCap: 2 });
    expect(asked).toEqual([]);
    expect(sentTo()).toHaveLength(1);
  });

  it("sends more than 100 people their email in batches of at most 100", async () => {
    const ids = Array.from({ length: 101 }, (_, i) => `p${String(i).padStart(3, "0")}`);
    for (const id of ids) await person(id);
    await morning("08:00", "08:06", { dailyCap: 500 });
    expect(mailer.batches.map((batch) => batch.messages.length)).toEqual([100, 1]);
    expect(sentTo()).toEqual(ids);
  });

  it("follows the choices made in the app: turned on, then unsubscribed from the link in the email", async () => {
    for (const name of ["stays", "leaves"]) {
      const { app, call } = await signedIn(`${name}@example.com`);
      expect((await call("PUT", "/account/weekly-email", { on: true, townSlug: "leeds" })).status).toBe(200);
      if (name === "leaves") {
        const token = await env.DB.prepare(
          'SELECT w."token" FROM "weekly_email" w JOIN "user" u ON u."id" = w."userId" WHERE u."email" = ?',
        )
          .bind("leaves@example.com")
          .first("token");
        await app.request(`http://localhost/weekly-email/unsubscribe?token=${token}`, { method: "POST" });
      }
    }
    await morning("08:00", "08:10", { webUrl: "https://example.com" });
    expect(sentTo()).toEqual(["stays"]);
    expect(mailer.sent[0]?.text).toContain("https://example.com/whats-on/leeds/");
  });

  it("logs the town, what happened and how many, and never an address", async () => {
    await person("ann");
    await person("bob");
    mailer.manyResult = { outcome: "sent", refused: [0] };
    await morning("08:00", "08:02");
    expect(logged.map((line) => JSON.parse(line))).toEqual([
      { kind: "weekly-email", week, town: "leeds", outcome: "prepared", picks: 1 },
      { kind: "weekly-email", week, town: "leeds", outcome: "sent", people: 2, refused: 1 },
    ]);
    expect(logged.join()).not.toContain("@");
  });
});

describe("when something fails", () => {
  const refused = { outcome: "refused", status: 422 } as const;

  it("tries a clear refusal again after 20 minutes, with the same key and email, and it arrives once", async () => {
    await person("ann", { sentWeek: lastWeek });
    await person("bob");
    mailer.manyResult = refused;
    await morning("08:00", "08:20");
    expect(mailer.batches).toHaveLength(1);
    expect(await markedWeek("ann")).toBe(lastWeek);
    expect(await markedWeek("bob")).toBeNull();
    expect(await townRow("leeds")).toMatchObject({ tries: 1 });

    mailer.manyResult = { outcome: "sent", refused: [] };
    await morning("08:22", "11:58");
    expect(mailer.batches).toHaveLength(2);
    expect(mailer.batches[1]).toEqual(mailer.batches[0]);
    expect(mailer.batches[0]?.key).toMatch(/^weekly\/2026-12-17\/leeds\/[0-9a-f]{64}$/);
    expect(sentTo()).toEqual(["ann", "bob"]);
    expect(await markedWeek("ann")).toBe(week);
  });

  it("never sends again after a time-out, and keeps its people marked", async () => {
    await person("ann");
    mailer.manyResult = { outcome: "unknown", status: null };
    await morning("08:00", "08:02");
    mailer.manyResult = { outcome: "sent", refused: [] };
    await morning("08:04", "11:58");
    expect(mailer.batches).toHaveLength(1);
    expect(await markedWeek("ann")).toBe(week);
    expect(await townRow("leeds")).toMatchObject({ tries: 1 });
  });

  it("treats an unexpected error from the mailer like a time-out, and does not log its words", async () => {
    await person("ann");
    const broken = createFakeMailer();
    broken.sendMany = async () => {
      throw new Error("could not reach ann@example.com");
    };
    await morning("08:00", "08:02", { mailer: broken });
    await morning("08:04", "11:58");
    expect(mailer.batches).toEqual([]);
    expect(await markedWeek("ann")).toBe(week);
    expect(logged.join()).toContain('"outcome":"unknown"');
    expect(logged.join()).not.toContain("@");
  });

  it("marks nobody while the website's address is not known, and sends once it is", async () => {
    await person("ann", { apiOrigin: "https://api.example.com", sentWeek: lastWeek });
    await morning("08:00", "08:02");
    expect(mailer.batches).toEqual([]);
    expect(await markedWeek("ann")).toBe(lastWeek);
    expect(await townRow("leeds")).toMatchObject({ tries: 1 });
    await morning("08:04", "08:22", { webUrl: "https://example.com" });
    expect(sentTo()).toEqual(["ann"]);
  });

  it("leaves a town whose send is always refused after 3 tries, and another town still gets its email", async () => {
    await person("ann");
    await person("cat", { town: "york" });
    const leedsRefused = createFakeMailer();
    const send = leedsRefused.sendMany;
    leedsRefused.sendMany = (messages, key) => {
      leedsRefused.manyResult = key.includes("/leeds/") ? refused : { outcome: "sent", refused: [] };
      return send(messages, key);
    };
    await morning("08:00", "11:58", { mailer: leedsRefused });
    expect(leedsRefused.batches.filter((batch) => batch.key.includes("/leeds/"))).toHaveLength(3);
    expect(leedsRefused.sent.map((one) => one.to)).toEqual(["cat@example.com"]);
    expect(await markedWeek("ann")).toBeNull();
    expect(await townRow("leeds")).toMatchObject({ tries: 3 });
  });

  it.each(["failed", "throws"] as const)(
    "leaves a town after 3 tries when its listings are always '%s', and another town still gets its email",
    async (answer) => {
      answers.set("leeds", answer);
      await person("ann");
      await person("cat", { town: "york" });
      await morning("08:00", "11:58");
      expect(asked.filter((town) => town === "leeds")).toHaveLength(3);
      expect(sentTo()).toEqual(["cat"]);
      expect(await townRow("leeds")).toMatchObject({ picks: null, madeAt: null, tries: 3 });
    },
  );

  it("counts a run that was cut short as a failed try", async () => {
    await person("ann");
    // The run never comes back from the providers.
    void runWeeklyEmail({
      database: env.DB,
      mailer,
      listingsNear: () => new Promise(() => {}),
      now: at("08:00"),
      dailyCap: 80,
    });
    await vi.waitFor(async () => expect(await townRow("leeds")).toMatchObject({ tries: 1, picks: null }));
    await morning("08:02", "08:18");
    expect(asked).toEqual([]);
    await morning("08:20", "08:40");
    expect(sentTo()).toEqual(["ann"]);
  });

  it("makes the picks again when the kept ones cannot be read", async () => {
    await person("ann");
    await env.DB.prepare('INSERT INTO "weekly_picks" ("week", "townSlug", "picks", "madeAt") VALUES (?, ?, ?, ?)')
      .bind(week, "leeds", '[{"id":"old shape"}]', at("08:00").toISOString())
      .run();
    await morning("08:02", "08:04");
    expect(asked).toEqual(["leeds"]);
    expect(sentTo()).toEqual(["ann"]);
  });

  it("does the work once when two runs start together", async () => {
    await person("ann");
    await Promise.all([run(at("08:00")), run(at("08:00"))]);
    expect(asked).toEqual(["leeds"]);
    expect(await townRow("leeds")).toMatchObject({ tries: 0 });
    await Promise.all([run(at("08:02")), run(at("08:02"))]);
    expect(mailer.batches).toHaveLength(1);
    expect(sentTo()).toEqual(["ann"]);
  });

  it("sends nothing to someone who unsubscribes while the run is under way", async () => {
    await person("ann");
    await person("bob");
    await run(at("08:00"));
    // The choice changes after the run has read who is waiting, just before it marks them.
    const database = new Proxy(env.DB, {
      get(target, name) {
        if (name !== "prepare") return Reflect.get(target, name).bind(target);
        return (sql: string) => {
          const statement = target.prepare(sql);
          if (!sql.startsWith('UPDATE "weekly_email"')) return statement;
          return {
            bind: (...values: unknown[]) => ({
              all: async () => {
                await target.prepare('UPDATE "weekly_email" SET "on" = 0 WHERE "userId" = ?').bind("bob").run();
                return statement.bind(...values).all();
              },
            }),
          };
        };
      },
    });
    await runWeeklyEmail({ database, mailer, listingsNear, now: at("08:02"), dailyCap: 80 });
    expect(sentTo()).toEqual(["ann"]);
    expect(await markedWeek("bob")).toBeNull();
  });
});
