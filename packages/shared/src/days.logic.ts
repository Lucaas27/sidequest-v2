import type { DayChip } from "./filters.ts";
import { inUk } from "./format.logic.ts";
import type { Listing, Weekday } from "./listing.ts";

// Day chips and which listings fall under them. Days are UK calendar days.

const weekdays: Weekday[] = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const weekdayLabels: Record<Weekday, string> = {
  mon: "Mon",
  tue: "Tue",
  wed: "Wed",
  thu: "Thu",
  fri: "Fri",
  sat: "Sat",
  sun: "Sun",
};

export type DayChipOption = { chip: DayChip; label: string };

// Up to 06:00 the next morning still counts as the night before.
const nightTail = 6 * 3_600_000 + 1;

const toDate = (now: Date | string) => (typeof now === "string" ? new Date(now) : now);

// The UK day numbers a chip covers (see inUk for day numbers).
function chipDays(chip: DayChip, now: Date | string): number[] {
  const today = inUk(toDate(now));
  if (chip === "today") return [today.dayNumber];
  if (chip === "tomorrow") return [today.dayNumber + 1];
  if (chip === "weekend") {
    // On Saturday: today and Sunday. On Sunday: today. Otherwise the coming Saturday and Sunday.
    if (today.weekday === 0) return [today.dayNumber];
    const toSaturday = 6 - today.weekday;
    return [today.dayNumber + toSaturday, today.dayNumber + toSaturday + 1];
  }
  if (chip === "everyWeek") return [];
  // A weekday chip means the coming day of that name, today included.
  const ahead = (weekdays.indexOf(chip) - today.weekday + 7) % 7;
  return [today.dayNumber + ahead];
}

// Today, Tomorrow, This weekend, then the weekdays of the coming week not already covered, then Every week.
// On the sample Friday: Today, Tomorrow, This weekend, Mon, Tue, Wed, Thu, Every week.
export function dayChips(now: Date | string): DayChipOption[] {
  const today = inUk(toDate(now));
  const covered = new Set([...chipDays("today", now), ...chipDays("tomorrow", now), ...chipDays("weekend", now)]);
  const chips: DayChipOption[] = [
    { chip: "today", label: "Today" },
    { chip: "tomorrow", label: "Tomorrow" },
    { chip: "weekend", label: "This weekend" },
  ];
  for (let ahead = 2; ahead <= 6; ahead++) {
    if (covered.has(today.dayNumber + ahead)) continue;
    const day = weekdays[(today.weekday + ahead) % 7] as Weekday;
    chips.push({ chip: day, label: weekdayLabels[day] });
  }
  chips.push({ chip: "everyWeek", label: "Every week" });
  return chips;
}

// Whether a listing goes under a day chip. Listings without a confirmed date never do.
// A weekly listing goes under its weekday (and Today, Tomorrow or This weekend when that is its day) and Every week.
// A one-off listing goes under each UK day it is on, but not once it has ended.
export function matchesDay(listing: Listing, chip: DayChip, now: Date | string): boolean {
  if (!listing.dateConfirmed || listing.start === null) return false;
  const nowDate = toDate(now);
  if (listing.recurring) {
    if (chip === "everyWeek") return true;
    const today = inUk(nowDate);
    return chipDays(chip, now).some(
      (d) => weekdays[(today.weekday + d - today.dayNumber) % 7] === listing.recurring?.day,
    );
  }
  if (chip === "everyWeek") return false;
  const start = new Date(listing.start);
  const end = listing.end === null ? null : new Date(listing.end);
  if (end !== null && end <= nowDate) return false;
  // Something on right now is always under Today, even in the small hours after midnight.
  if (chip === "today" && end !== null && start <= nowDate) return true;
  const first = inUk(start).dayNumber;
  // A night out that ends before 06:00 (or at midnight) belongs to the night it began, not the next day.
  const last = end === null ? first : Math.max(first, inUk(new Date(end.getTime() - nightTail)).dayNumber);
  return chipDays(chip, now).some((d) => d >= first && d <= last);
}
