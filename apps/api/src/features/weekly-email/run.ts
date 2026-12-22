import { type ListingsQuery, type ListingsReply, type Town, ukTowns, WeeklyPicks } from "@app/shared";
import { reviewerEmail } from "../../auth/auth.ts";
import type { Mailer, Message, SendManyResult } from "../../mailer/mailer.ts";
import { weeklyEmail } from "./email.logic.ts";
import { webOrigin, weeklyPicks } from "./picks.logic.ts";
import { nextBatch, nextTown, sendingWeek, sendKey, townFor, type Waiting } from "./send.logic.ts";

// The Thursday send. A free Worker may make 50 outside calls per run and one town's listings take over 40, so each run
// does one piece of work for one town: it prepares the town's picks, or sends one batch.

export type WeeklyRun = {
  database: D1Database;
  mailer: Mailer;
  listingsNear(query: ListingsQuery): Promise<ListingsReply>;
  now: Date;
  // WEB_URL, when it is set.
  webUrl?: string;
  dailyCap: number;
};

type Person = Waiting & { email: string; token: string; apiOrigin: string; townSlug: string };
// What a run came to, for the log. A failed one counts towards the town's three tries.
type Outcome = { failed: boolean; log: Record<string, string | number> };

// The same distance the app and the website use for a town.
const townKm = 25;

async function markedThisWeek(database: D1Database, week: string): Promise<number> {
  const n = await database
    .prepare('SELECT COUNT(*) AS n FROM "weekly_email" WHERE "sentWeek" = ?')
    .bind(week)
    .first<number>("n");
  return n ?? 0;
}

// Everyone who should get this week's email and has not, with the town to send them.
async function peopleWaiting(database: D1Database, week: string): Promise<Person[]> {
  // The kept copy also holds every saved listing, so the database reads just the town out of it.
  const { results } = await database
    .prepare(
      `SELECT w."userId", w."sentWeek", w."changedAt", w."token", w."apiOrigin", w."townSlug", u."email",
        CASE WHEN json_valid(a."state") THEN
          CASE WHEN json_type(a."state", '$.townPicked') = 'true' AND json_type(a."state", '$.townSlug') = 'text'
            THEN json_extract(a."state", '$.townSlug') END
        END AS "accountTown"
      FROM "weekly_email" w
      JOIN "user" u ON u."id" = w."userId"
      LEFT JOIN "account_state" a ON a."userId" = w."userId"
      WHERE w."on" = 1 AND u."emailVerified" = 1 AND w."sentWeek" IS NOT ? AND lower(u."email") <> ?`,
    )
    .bind(week, reviewerEmail)
    .all<Person & { accountTown: string | null }>();
  return results.flatMap(({ accountTown, ...person }) => {
    const townSlug = townFor(accountTown, person.townSlug);
    return townSlug ? [{ ...person, townSlug }] : [];
  });
}

const notTried = (week: string, townSlug: string): WeeklyPicks => ({
  week,
  townSlug,
  picks: null,
  madeAt: null,
  triedAt: null,
  tries: 0,
});

type PicksRow = Omit<WeeklyPicks, "picks"> & { picks: string | null };

function picksFrom(row: PicksRow): WeeklyPicks {
  try {
    return WeeklyPicks.parse({ ...row, picks: row.picks === null ? null : JSON.parse(row.picks) });
  } catch {
    // Picks kept in an older shape are made again, so that they cannot stop every other town.
    return { ...row, picks: null, madeAt: null };
  }
}

async function townsThisWeek(database: D1Database, week: string): Promise<Map<string, WeeklyPicks>> {
  const { results } = await database
    .prepare('SELECT * FROM "weekly_picks" WHERE "week" = ?')
    .bind(week)
    .all<PicksRow>();
  return new Map(results.map((row) => [row.townSlug, picksFrom(row)]));
}

// Takes the town for this run, counted as a failed try until the work succeeds. false when another run has it.
async function claim(database: D1Database, town: WeeklyPicks, now: Date): Promise<boolean> {
  const { meta } = await database
    .prepare(
      `INSERT INTO "weekly_picks" ("week", "townSlug", "triedAt", "tries") VALUES (?1, ?2, ?3, 1)
      ON CONFLICT ("week", "townSlug") DO UPDATE SET "triedAt" = excluded."triedAt", "tries" = "tries" + 1
      WHERE "triedAt" IS ?4 AND "tries" = ?5`,
    )
    .bind(town.week, town.townSlug, now.toISOString(), town.triedAt, town.tries)
    .run();
  return meta.changes > 0;
}

async function prepare(run: WeeklyRun, week: string, town: Town): Promise<Outcome> {
  let reply: ListingsReply;
  try {
    reply = await run.listingsNear({ lat: town.lat, lng: town.lng, km: townKm });
  } catch {
    return { failed: true, log: { outcome: "listings-failed" } };
  }
  const picks = weeklyPicks(reply.listings, town, run.now);
  if (picks.length === 0 && Object.values(reply.sources).includes("failed")) {
    return { failed: true, log: { outcome: "listings-failed" } };
  }
  await run.database
    .prepare('UPDATE "weekly_picks" SET "picks" = ?, "madeAt" = ? WHERE "week" = ? AND "townSlug" = ?')
    .bind(JSON.stringify(picks), run.now.toISOString(), week, town.slug)
    .run();
  return { failed: false, log: { outcome: picks.length > 0 ? "prepared" : "nothing-on", picks: picks.length } };
}

// Marks people as sent this week and gives back the ids that changed: someone who has just unsubscribed, or whom
// another run has taken, does not. Lists travel as JSON, because D1 takes at most 100 values in one statement.
async function mark(run: WeeklyRun, week: string, batch: readonly Person[]): Promise<Set<string>> {
  const { results } = await run.database
    .prepare(
      `UPDATE "weekly_email" SET "sentWeek" = ?1
      WHERE "userId" IN (SELECT "value" FROM json_each(?2)) AND "on" = 1 AND "sentWeek" IS NOT ?1
        AND (SELECT COUNT(*) FROM "weekly_email" WHERE "sentWeek" = ?1) <= ?3
      RETURNING "userId"`,
    )
    .bind(week, JSON.stringify(batch.map((person) => person.userId)), run.dailyCap - batch.length)
    .all<{ userId: string }>();
  return new Set(results.map((row) => row.userId));
}

// Undoes mark for emails that certainly did not go out.
async function putBack(database: D1Database, week: string, people: readonly Person[]): Promise<void> {
  await database
    .prepare(
      `UPDATE "weekly_email" SET "sentWeek" = (SELECT "value" FROM json_each(?1) WHERE "key" = "weekly_email"."userId")
      WHERE "userId" IN (SELECT "key" FROM json_each(?1)) AND "sentWeek" = ?2`,
    )
    .bind(JSON.stringify(Object.fromEntries(people.map((person) => [person.userId, person.sentWeek]))), week)
    .run();
}

async function send(run: WeeklyRun, town: Town, kept: WeeklyPicks, batch: readonly Person[]): Promise<Outcome> {
  const { week, picks, madeAt } = kept;
  let written: { person: Person; message: Message }[];
  try {
    // Written before anyone is marked, so a problem here changes nothing. madeAt stands in for the clock, which keeps
    // a second try the same to the letter.
    written = batch.map((person) => {
      const site = webOrigin(person.apiOrigin, run.webUrl);
      const { apiOrigin, token } = person;
      const email = weeklyEmail({
        town,
        picks: picks ?? [],
        webOrigin: site,
        apiOrigin,
        token,
        now: madeAt ?? run.now,
      });
      return { person, message: { to: person.email, ...email } };
    });
  } catch (err) {
    // The person's address is not part of what weeklyEmail is given, so it cannot be in the message.
    const reason = err instanceof Error ? err.message : "unknown";
    return { failed: true, log: { outcome: "not-written", reason } };
  }

  const marked = await mark(run, week, batch);
  const going = written.filter(({ person }) => marked.has(person.userId));
  const people = going.length;
  if (people === 0) return { failed: false, log: { outcome: "sent", people, refused: 0 } };

  // Until the mailer is asked, nothing can have gone out. From then on, an error may hide emails that did.
  let result: SendManyResult = { outcome: "refused", status: null };
  try {
    const key = await sendKey(week, town.slug, [...marked]);
    result = { outcome: "unknown", status: null };
    result = await run.mailer.sendMany(
      going.map(({ message }) => message),
      key,
    );
  } catch {
    // The error is dropped, as it could hold an address.
  }
  if (result.outcome === "sent") {
    return { failed: false, log: { outcome: "sent", people, refused: result.refused.length } };
  }
  if (result.outcome === "refused") {
    await putBack(
      run.database,
      week,
      going.map(({ person }) => person),
    );
  }
  return { failed: true, log: { outcome: result.outcome, people, status: result.status ?? "none" } };
}

export async function runWeeklyEmail(run: WeeklyRun): Promise<void> {
  const { database, now } = run;
  const week = sendingWeek(now);
  if (!week) return;
  const capLeft = run.dailyCap - (await markedThisWeek(database, week));
  if (capLeft <= 0) return;

  const waiting = await peopleWaiting(database, week);
  const towns = await townsThisWeek(database, week);
  const keptFor = (slug: string) => towns.get(slug) ?? notTried(week, slug);
  const next = nextTown([...new Set(waiting.map((person) => person.townSlug))].map(keptFor), now);
  const town = ukTowns().find((one) => one.slug === next?.townSlug);
  if (!next || !town) return;

  const kept = keptFor(town.slug);
  if (!(await claim(database, kept, now))) return;
  const here = waiting.filter((person) => person.townSlug === town.slug);
  const { failed, log } =
    next.work === "prepare" ? await prepare(run, week, town) : await send(run, town, kept, nextBatch(here, capLeft));
  if (!failed) {
    await database
      .prepare('UPDATE "weekly_picks" SET "tries" = "tries" - 1 WHERE "week" = ? AND "townSlug" = ?')
      .bind(week, town.slug)
      .run();
  }
  console.log(JSON.stringify({ kind: "weekly-email", week, town: town.slug, ...log }));
}
