import {
  type Listing,
  type ListingLabel,
  type Mood,
  type SkiddleEvent,
  toUkDateTime,
  ukDateTimeFromWallClock,
} from "@app/shared";

// Turns one Skiddle event into a Sidequest listing, or null when it should be left out.

export type SkiddleOptions = {
  // Our Skiddle affiliate tag, added to the book link as sktag.
  affiliateTag: string;
  now: Date;
};

// Moods for each Skiddle event code. Codes not listed get no mood.
const moodsByCode: Record<string, Mood[]> = {
  LIVE: ["lively"],
  CLUB: ["lively"],
  LGB: ["lively"],
  COMEDY: ["lively"],
  FEST: ["lively", "outdoorsy"],
  SPORT: ["lively", "outdoorsy"],
  THEATRE: ["cultured"],
  ARTS: ["cultured"],
  EXHIB: ["cultured", "somethingNew"],
  KIDS: ["familyFun"],
  BARPUB: ["chilled", "foodDrink"],
  FOOD: ["foodDrink"],
  DATE: ["somethingNew"],
  EXPER: ["somethingNew"],
};
const outdoorCodes = new Set(["FEST", "SPORT"]);

function isFilm(event: SkiddleEvent): boolean {
  if (event.EventCode.toUpperCase() === "FILM") return true;
  if (/cinema/i.test(event.venue.type ?? "")) return true;
  return (event.genres ?? []).some((g) => /^(film|cinema|movies?)$/i.test(g.name?.trim() ?? ""));
}

function coordinate(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || (typeof value === "string" && value.trim() === "")) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function httpsPhoto(event: SkiddleEvent): string | null {
  for (const url of [event.xlargeimageurl, event.largeimageurl, event.imageurl]) {
    if (url?.startsWith("https://")) return url;
  }
  return null;
}

type Price = { priceGBP: number; priceFrom: boolean };

// Reads entry price text such as "0", "7.50", "Free", "GBP 21.50 - GBP 74.50" or "From £5".
function priceFromText(text: string): Price | null {
  if (/free/i.test(text)) return { priceGBP: 0, priceFrom: false };
  const amounts = [...text.matchAll(/\d+(?:\.\d+)?/g)].map((m) => Number(m[0]));
  if (amounts.length === 0) return null;
  const lowest = Math.min(...amounts);
  const range = new Set(amounts).size > 1 || /^\s*from\b/i.test(text);
  return { priceGBP: lowest, priceFrom: range };
}

function price(event: SkiddleEvent): Price | null {
  const fromText = priceFromText(event.entryprice ?? "");
  if (fromText) return fromText;
  const tickets = event.ticketpricing;
  if (!tickets || !Number.isFinite(tickets.minPrice) || tickets.minPrice < 0) return null;
  return { priceGBP: tickets.minPrice, priceFrom: tickets.maxPrice > tickets.minPrice };
}

function minimumAge(event: SkiddleEvent): number | null {
  const n = Number(String(event.minage ?? "").trim());
  return Number.isInteger(n) && n > 0 ? n : null;
}

// "BLACKBURN" reads as "Blackburn"; names already in mixed case are kept.
function tidyPlace(text: string): string {
  const t = text.trim();
  if (t !== t.toUpperCase()) return t;
  return t.toLowerCase().replace(/(^|[\s-])\p{L}/gu, (c) => c.toUpperCase());
}

function bookUrl(link: string, affiliateTag: string): string | null {
  try {
    const url = new URL(link);
    if (url.protocol !== "https:") return null;
    if (affiliateTag) url.searchParams.set("sktag", affiliateTag);
    return url.toString();
  } catch {
    return null;
  }
}

function isCancelled(event: SkiddleEvent): boolean {
  const c = event.cancelled;
  return c === true || c === 1 || c === "1";
}

export function skiddleToListing(event: SkiddleEvent, { affiliateTag, now }: SkiddleOptions): Listing | null {
  if (isFilm(event) || isCancelled(event)) return null;

  const lat = coordinate(event.venue.latitude);
  const lng = coordinate(event.venue.longitude);
  if (lat === null || lng === null || (lat === 0 && lng === 0)) return null;

  const photo = httpsPhoto(event);
  const book = bookUrl(event.link, affiliateTag);
  const cost = price(event);
  const title = event.eventname.trim();
  const venue = (event.venue.name ?? "").trim();
  if (!photo || !book || !cost || !title || !venue) return null;

  const start = event.startdate ? ukDateTimeFromWallClock(event.startdate) : null;
  const endTime = start && event.enddate ? ukDateTimeFromWallClock(event.enddate) : null;
  const end = start && endTime && Date.parse(endTime) >= Date.parse(start) ? endTime : null;

  const code = event.EventCode.toUpperCase();
  const age = minimumAge(event);
  const labels: ListingLabel[] = [];
  if (cost.priceGBP === 0 && !cost.priceFrom) labels.push("free");
  if (code === "KIDS") labels.push("family");
  if (age !== null && age >= 18) labels.push("adultsOnly");

  return {
    id: `skiddle-${event.id}`,
    source: "skiddle",
    title,
    photo,
    start,
    end,
    dateConfirmed: start !== null,
    recurring: null,
    priceGBP: cost.priceGBP,
    priceFrom: cost.priceFrom,
    priceNote: null,
    lat,
    lng,
    venue,
    area: tidyPlace(event.venue.town || event.venue.postcode_lookup || venue),
    labels,
    moods: moodsByCode[code] ?? [],
    outdoor: outdoorCodes.has(code),
    ages: age === null ? null : `Ages ${age} and over`,
    meetingPoint: null,
    description: event.description?.trim() || title,
    addedAt: toUkDateTime(now),
    bookUrl: book,
  };
}
