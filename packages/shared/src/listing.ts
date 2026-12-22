import { z } from "zod";

// One listing shape for every provider (Skiddle events, Viator experiences) and for the sample data.

// Times are ISO strings in UK time: +00:00 in winter (GMT), +01:00 in summer (BST).
export const UkDateTime = z.iso
  .datetime({ offset: true })
  .refine((s) => s.endsWith("+00:00") || s.endsWith("+01:00"), "must carry a UK offset (+00:00 or +01:00)");
export type UkDateTime = z.infer<typeof UkDateTime>;

const HttpsUrl = z.url({ protocol: /^https$/ });

export const ListingSource = z.enum(["skiddle", "viator"]);
export type ListingSource = z.infer<typeof ListingSource>;

export const ListingLabel = z.enum(["free", "family", "accessible", "adultsOnly"]);
export type ListingLabel = z.infer<typeof ListingLabel>;

export const Mood = z.enum(["chilled", "lively", "outdoorsy", "somethingNew", "familyFun", "cultured", "foodDrink"]);
export type Mood = z.infer<typeof Mood>;

export const Weekday = z.enum(["mon", "tue", "wed", "thu", "fri", "sat", "sun"]);
export type Weekday = z.infer<typeof Weekday>;

// A listing that repeats, for example every Tuesday at 20:00 (UK time).
export const Recurring = z.object({
  every: z.literal("week"),
  day: Weekday,
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "must be HH:MM"),
});
export type Recurring = z.infer<typeof Recurring>;

// Sample weather for outdoor listings, shown on Details.
export const Forecast = z.object({
  tempC: z.number(),
  summary: z.string().min(1),
});
export type Forecast = z.infer<typeof Forecast>;

export const Listing = z
  .object({
    id: z.string().min(1),
    source: ListingSource,
    title: z.string().min(1),
    photo: HttpsUrl,
    // start is null when the organiser has not set a date (dateConfirmed false).
    // For a weekly listing, start is the next time it happens.
    start: UkDateTime.nullable(),
    end: UkDateTime.nullable(),
    dateConfirmed: z.boolean(),
    recurring: Recurring.nullable(),
    // Lowest price in pounds; 0 means free.
    priceGBP: z.number().nonnegative(),
    // true when the price is a minimum ("From £12").
    priceFrom: z.boolean(),
    // For example "per adult". null when there is nothing to add.
    priceNote: z.string().min(1).nullable(),
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    venue: z.string().min(1),
    area: z.string().min(1),
    labels: z.array(ListingLabel),
    moods: z.array(Mood),
    outdoor: z.boolean(),
    // Age guidance as shown, for example "Ages 16 and over". null when open to all.
    ages: z.string().min(1).nullable(),
    // Where people meet, for tours and walks. null when it is simply the venue.
    meetingPoint: z.string().min(1).nullable(),
    // true when lat, lng and venue are a stop on the tour, because the provider gives no position for where it starts.
    approxPlace: z.boolean().optional(),
    description: z.string().min(1),
    addedAt: UkDateTime,
    // The provider's affiliate link, opened outside the app.
    bookUrl: HttpsUrl,
    forecast: Forecast.optional(),
  })
  .superRefine((l, ctx) => {
    if (l.dateConfirmed && l.start === null) {
      ctx.addIssue({ code: "custom", path: ["start"], message: "a confirmed date needs a start time" });
    }
    if (!l.dateConfirmed && l.start !== null) {
      ctx.addIssue({ code: "custom", path: ["start"], message: "an unconfirmed date must not carry a start time" });
    }
    if (l.start === null && l.end !== null) {
      ctx.addIssue({ code: "custom", path: ["end"], message: "an end time needs a start time" });
    }
    if (l.start !== null && l.end !== null && Date.parse(l.end) < Date.parse(l.start)) {
      ctx.addIssue({ code: "custom", path: ["end"], message: "end must not be before start" });
    }
    if (new Set(l.labels).size !== l.labels.length) {
      ctx.addIssue({ code: "custom", path: ["labels"], message: "labels must not repeat" });
    }
    if (new Set(l.moods).size !== l.moods.length) {
      ctx.addIssue({ code: "custom", path: ["moods"], message: "moods must not repeat" });
    }
  });
export type Listing = z.infer<typeof Listing>;

export const Town = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});
export type Town = z.infer<typeof Town>;

// A point on the map: the person's location, a town centre or a listing.
export const LatLng = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});
export type LatLng = z.infer<typeof LatLng>;
