import { z } from "zod";

// What Viator's Partner API (version 2.0) sends back, keeping only the fields Sidequest uses.
// Other fields are allowed and ignored.

export const ViatorImageVariant = z.object({
  url: z.string(),
  width: z.number(),
  height: z.number(),
});
export type ViatorImageVariant = z.infer<typeof ViatorImageVariant>;

export const ViatorImage = z.object({
  isCover: z.boolean().optional(),
  variants: z.array(ViatorImageVariant),
});
export type ViatorImage = z.infer<typeof ViatorImage>;

const ViatorPlaceRef = z.object({ ref: z.string() });
const ViatorItineraryItems = z
  .array(
    z.object({
      pointOfInterestLocation: z.object({ location: ViatorPlaceRef }).optional(),
      passByWithoutStopping: z.boolean().optional(),
    }),
  )
  .optional();

// Where a tour goes. Each kind of tour fills in different parts: itineraryItems (standard), days (several days),
// activityInfo and pointsOfInterest (activities such as a class), routes (hop-on hop-off buses).
export const ViatorItinerary = z.object({
  itineraryItems: ViatorItineraryItems,
  days: z.array(z.object({ items: ViatorItineraryItems })).optional(),
  activityInfo: z.object({ location: ViatorPlaceRef.optional() }).optional(),
  pointsOfInterest: z.array(ViatorPlaceRef).optional(),
  routes: z
    .array(z.object({ stops: z.array(z.object({ stopLocation: ViatorPlaceRef.optional() })).optional() }))
    .optional(),
});
export type ViatorItinerary = z.infer<typeof ViatorItinerary>;

// One product from POST /products/search. The search reply has no meeting point and no pricing type;
// pricingInfo and logistics come from the product details reply (GET /products/{code}) and are optional here
// so a search product can be filled in with them.
export const ViatorProduct = z.object({
  productCode: z.string().min(1),
  title: z.string(),
  description: z.string().optional(),
  images: z.array(ViatorImage).default([]),
  pricing: z.object({
    summary: z.object({ fromPrice: z.number().nonnegative().optional() }),
    currency: z.string(),
  }),
  productUrl: z.string(),
  tags: z.array(z.number()).default([]),
  // How long it lasts: a fixed length, or a range (from and to) when it varies.
  duration: z
    .object({
      fixedDurationInMinutes: z.number().positive().optional(),
      variableDurationFromMinutes: z.number().positive().optional(),
      variableDurationToMinutes: z.number().positive().optional(),
    })
    .optional(),
  // 'PER_PERSON' or 'UNIT_PRICED' (a price for the whole group or vehicle).
  pricingInfo: z.object({ type: z.string() }).optional(),
  logistics: z
    .object({
      start: z
        .array(
          z.object({
            location: z.object({ ref: z.string() }),
            description: z.string().optional(),
          }),
        )
        .optional(),
    })
    .optional(),
  // Only a stand-in position comes from here, so a shape we do not know is ignored rather than losing the product.
  itinerary: ViatorItinerary.optional().catch(undefined),
});
export type ViatorProduct = z.infer<typeof ViatorProduct>;

// The parts of GET /products/{code} that the search reply lacks: the pricing type, start points and stops.
export const ViatorProductDetails = ViatorProduct.pick({
  productCode: true,
  pricingInfo: true,
  logistics: true,
  itinerary: true,
});
export type ViatorProductDetails = z.infer<typeof ViatorProductDetails>;

export const ViatorProductsReply = z.object({
  products: z.array(ViatorProduct).default([]),
  totalCount: z.number().optional(),
});
export type ViatorProductsReply = z.infer<typeof ViatorProductsReply>;

// One place from POST /locations/bulk. Tripadvisor places carry a name, address and centre;
// Google places carry only a Google place id, so name, address and center are optional.
export const ViatorLocation = z.object({
  provider: z.string(),
  reference: z.string(),
  name: z.string().optional(),
  address: z
    .object({
      street: z.string().optional(),
      administrativeArea: z.string().optional(),
      state: z.string().optional(),
      countryCode: z.string().optional(),
      postcode: z.string().optional(),
    })
    .optional(),
  center: z.object({ latitude: z.number(), longitude: z.number() }).optional(),
});
export type ViatorLocation = z.infer<typeof ViatorLocation>;

export const ViatorLocationsReply = z.object({
  locations: z.array(ViatorLocation).default([]),
});
export type ViatorLocationsReply = z.infer<typeof ViatorLocationsReply>;

export const ViatorWeekday = z.enum(["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"]);
export type ViatorWeekday = z.infer<typeof ViatorWeekday>;

// A day Viator cannot sell, for example { date: '2026-12-25', reason: 'SOLD_OUT' }.
const ViatorUnavailableDate = z.object({ date: z.string(), reason: z.string().optional() });

// GET /availability/schedules/{code}: when a product runs. Dates are 'YYYY-MM-DD' and times 'HH:MM', both in
// the product's local time (UK time here). A season with no endDate runs on with no end. A pricing record
// with timedEntries starts at those times on its days; one without them is open all day (opening hours).
export const ViatorSchedule = z.object({
  productCode: z.string().min(1),
  bookableItems: z
    .array(
      z.object({
        productOptionCode: z.string().optional(),
        seasons: z.array(
          z.object({
            startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
            endDate: z
              .string()
              .regex(/^\d{4}-\d{2}-\d{2}$/)
              .optional(),
            pricingRecords: z.array(
              z.object({
                daysOfWeek: z.array(ViatorWeekday).default([]),
                timedEntries: z
                  .array(
                    z.object({
                      startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
                      unavailableDates: z.array(ViatorUnavailableDate).default([]),
                    }),
                  )
                  .default([]),
                unavailableDates: z.array(ViatorUnavailableDate).default([]),
              }),
            ),
          }),
        ),
      }),
    )
    .default([]),
});
export type ViatorSchedule = z.infer<typeof ViatorSchedule>;
