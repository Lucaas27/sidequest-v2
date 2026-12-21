import type { UkDateTime } from "./listing.ts";

// UK time (Europe/London): +00:00 in winter (GMT), +01:00 in summer (BST).

const londonOffset = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", timeZoneName: "longOffset" });

// Minutes the UK is ahead of UTC at a moment: 0 or 60.
function offsetMinutesAt(ms: number): number {
  const name = londonOffset.formatToParts(new Date(ms)).find((p) => p.type === "timeZoneName")?.value ?? "GMT";
  const m = /([+-])(\d{2}):(\d{2})/.exec(name);
  if (!m) return 0;
  const minutes = Number(m[2]) * 60 + Number(m[3]);
  return m[1] === "-" ? -minutes : minutes;
}

function offsetText(minutes: number): string {
  return minutes === 60 ? "+01:00" : "+00:00";
}

const pad = (n: number) => String(n).padStart(2, "0");

// Reads "YYYY-MM-DDTHH:MM[:SS]" as a UK clock time and adds the UK offset for that day.
// Any offset already on the text is ignored. Gives null when the text is not a real date and time.
export function ukDateTimeFromWallClock(text: string): UkDateTime | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/.exec(text);
  if (!m) return null;
  const [y, mo, d, h, mi, s] = [m[1], m[2], m[3], m[4], m[5], m[6] ?? "00"].map(Number) as [
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  const asUtc = Date.UTC(y, mo - 1, d, h, mi, s);
  const check = new Date(asUtc);
  if (
    check.getUTCFullYear() !== y ||
    check.getUTCMonth() !== mo - 1 ||
    check.getUTCDate() !== d ||
    check.getUTCHours() !== h ||
    check.getUTCMinutes() !== mi ||
    check.getUTCSeconds() !== s
  ) {
    return null;
  }
  // Guess with the offset an hour earlier, then check it at the moment it gives.
  const offset = offsetMinutesAt(asUtc - offsetMinutesAt(asUtc - 3_600_000) * 60_000);
  return `${y}-${pad(mo)}-${pad(d)}T${pad(h)}:${pad(mi)}:${pad(s)}${offsetText(offset)}`;
}

// Writes a moment as UK time, for example "2026-12-21T18:05:09+00:00".
export function toUkDateTime(date: Date): UkDateTime {
  const offset = offsetMinutesAt(date.getTime());
  const local = new Date(date.getTime() + offset * 60_000);
  return `${local.toISOString().slice(0, 19)}${offsetText(offset)}`;
}
