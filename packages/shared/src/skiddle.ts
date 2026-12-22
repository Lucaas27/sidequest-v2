import { z } from "zod";

// The parts of Skiddle's events search reply (GET /api/v1/events/search/) that we use.
// Unknown fields are kept, so a new field from Skiddle never breaks the check.

const IdText = z.union([z.string(), z.number()]).transform(String);
const Coordinate = z.union([z.number(), z.string()]).nullable().optional();

export const SkiddleVenue = z.looseObject({
  name: z.string().optional(),
  town: z.string().nullable().optional(),
  postcode_lookup: z.string().nullable().optional(),
  latitude: Coordinate,
  longitude: Coordinate,
  type: z.string().nullable().optional(),
});
export type SkiddleVenue = z.infer<typeof SkiddleVenue>;

export const SkiddleEvent = z.looseObject({
  id: IdText,
  // For example LIVE, CLUB, FEST, KIDS, FILM, SPORT.
  EventCode: z.string(),
  eventname: z.string(),
  cancelled: z.union([z.string(), z.number(), z.boolean()]).optional(),
  venue: SkiddleVenue,
  imageurl: z.string().nullable().optional(),
  largeimageurl: z.string().nullable().optional(),
  xlargeimageurl: z.string().nullable().optional(),
  link: z.string(),
  date: z.string().nullable().optional(),
  // UK clock time. Skiddle writes +00:00 on it even in summer.
  startdate: z.string().nullable().optional(),
  enddate: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  // Text such as "", "18". Empty means no age limit.
  minage: z.union([z.string(), z.number()]).nullable().optional(),
  // Text such as "", "0", "7.50", "GBP 21.50 - GBP 74.50", "Free".
  entryprice: z.string().nullable().optional(),
  ticketpricing: z.looseObject({ minPrice: z.number(), maxPrice: z.number() }).nullable().optional(),
  // Skiddle sends a genre with a null name for some events.
  genres: z
    .array(z.looseObject({ name: z.string().nullable().optional() }))
    .nullable()
    .optional(),
});
export type SkiddleEvent = z.infer<typeof SkiddleEvent>;

export const SkiddleSearchReply = z.looseObject({
  error: z.union([z.number(), z.string()]).optional(),
  totalcount: z.union([z.string(), z.number()]).optional(),
  // One event we cannot read is left out rather than losing the whole town. When none can be read, Skiddle's reply
  // has changed shape, so it is refused and the source shows as failed.
  results: z.array(z.unknown()).transform((items, ctx) => {
    const events = items.flatMap((item) => {
      const event = SkiddleEvent.safeParse(item);
      return event.success ? [event.data] : [];
    });
    if (items.length > 0 && events.length === 0) {
      ctx.addIssue({ code: "custom", message: "No Skiddle event could be read" });
      return z.NEVER;
    }
    return events;
  }),
});
export type SkiddleSearchReply = z.infer<typeof SkiddleSearchReply>;
