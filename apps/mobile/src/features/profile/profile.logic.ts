import { type Filters, moodNames } from "@app/shared";

// The words on Profile that the shared format functions do not give.

// The Moods row: every chosen mood by name, or 'Any' when none are picked.
export function moodsText(filters: Filters): string {
  return filters.moods.length === 0 ? "Any" : filters.moods.map((m) => moodNames[m]).join(", ");
}

// The Saved reminders row and its choices: '1 hour before', '2 hours before'.
export function reminderText(hours: number): string {
  return `${hours} ${hours === 1 ? "hour" : "hours"} before`;
}

// The line under Weekly email. It speaks of 'your town', so it reads the same whichever town is picked.
export function weeklyEmailText(): string {
  return "Picks for your town every Thursday.";
}

// 'Version 1.0' for 1.0.0, as on the mockup; other versions read in full.
export function versionText(version: string): string {
  return `Version ${version.replace(/^(\d+\.\d+)\.0$/, "$1")}`;
}

export const benefits = [
  "See every pick, not just 3 a day (6 at weekends)",
  "Keep your saved list on all your devices",
  "Get the weekly email of picks for your town",
];

export const accountsSoonLines = [
  "Soon you’ll be able to sign in or join free to see every pick, keep your saved list on all your devices and get the weekly email.",
  "Until then, everything you choose stays on this phone.",
];

export const moneyNote =
  "When you book through Sidequest, the provider may pay us a small fee. Your price stays the same.";

export const moneyLines = [
  "Sidequest is free to use. When you book through Sidequest, the provider may pay us a small fee.",
  "Your price stays the same as booking with the provider yourself.",
];

export function sourcesText(version: string): string {
  return `Listings from Skiddle and Viator. Prices in pounds, distances in kilometres. ${versionText(version)}`;
}

// The API's own pages, or null when the build has no API address.
export function aboutLinks(apiUrl: string | undefined): { privacy: string | null; help: string | null } {
  const base = apiUrl ? apiUrl.replace(/\/+$/, "") : null;
  return { privacy: base ? `${base}/privacy` : null, help: base ? `${base}/support` : null };
}
