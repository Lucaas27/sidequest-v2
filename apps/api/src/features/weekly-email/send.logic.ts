import { inUk, toUkDateTime, ukTowns, type WeeklyPicks } from "@app/shared";

// The rules for sending the weekly email: when, to whom, and which town is next.

const thursday = 4;
const maxTries = 3;
const waitAfterFailureMs = 20 * 60_000;
// The most emails the mailer takes in one call.
const maxBatch = 100;
export const defaultDailyCap = 80;

// Someone who should get this week's email and has not. sentWeek is the last week they were sent one.
export type Waiting = { userId: string; sentWeek: string | null; changedAt: string };
export type TownWeek = Pick<WeeklyPicks, "townSlug" | "picks" | "triedAt" | "tries">;
export type Work = "prepare" | "send";

// The week to send for, named by its Thursday. null outside Thursday 08:00 to 11:59, UK time.
export function sendingWeek(now: Date): string | null {
  const { weekday, time } = inUk(now);
  return weekday === thursday && time >= "08:00" && time < "12:00" ? toUkDateTime(now).slice(0, 10) : null;
}

// The most people to email in one week. Anything but a whole number gives the default; 0 sends nothing.
export function dailyCapFrom(value: unknown): number {
  const text = String(value ?? "").trim();
  return /^\d+$/.test(text) ? Number(text) : defaultDailyCap;
}

// The town picked in the app, else the one kept with the email choice. null when we know neither.
export function townFor(accountTown: string | null, rowTown: string): string | null {
  const known = new Set(ukTowns().map((town) => town.slug));
  return [accountTown, rowTown].find((slug) => slug !== null && known.has(slug)) ?? null;
}

// What to do next for a town with people waiting, or null when there is nothing to do now.
export function workFor(town: TownWeek, now: Date): Work | null {
  if (town.tries >= maxTries) return null;
  const sinceTried = town.triedAt === null ? Number.POSITIVE_INFINITY : now.getTime() - Date.parse(town.triedAt);
  // A run also counts as a failed try while it is working, so this keeps a second run away from its town.
  if (town.tries > 0 && sinceTried < waitAfterFailureMs) return null;
  if (town.picks === null) return "prepare";
  return town.picks.length > 0 ? "send" : null;
}

// Of the towns with people waiting, the one with work that was tried least recently. Never tried comes first.
export function nextTown(towns: readonly TownWeek[], now: Date): { townSlug: string; work: Work } | null {
  const ready = towns.flatMap((town) => {
    const work = workFor(town, now);
    return work ? [{ townSlug: town.townSlug, work, order: `${town.triedAt ?? ""} ${town.townSlug}` }] : [];
  });
  const first = ready.sort((a, b) => (a.order < b.order ? -1 : 1))[0];
  return first ? { townSlug: first.townSlug, work: first.work } : null;
}

// Who gets the next batch: those waiting longest since their last email, or since they asked for their first.
export function nextBatch<Person extends Waiting>(waiting: readonly Person[], capLeft: number): Person[] {
  const order = (one: Waiting) => `${one.sentWeek ?? one.changedAt} ${one.userId}`;
  return [...waiting].sort((a, b) => (order(a) < order(b) ? -1 : 1)).slice(0, Math.min(maxBatch, Math.max(0, capLeft)));
}

// The key that lets the mailer see a second try as the same batch.
export async function sendKey(week: string, townSlug: string, userIds: readonly string[]): Promise<string> {
  const bytes = new TextEncoder().encode([...userIds].sort().join(","));
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  return `weekly/${week}/${townSlug}/${hash}`;
}
