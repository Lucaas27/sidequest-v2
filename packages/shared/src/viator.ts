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
});
export type ViatorProduct = z.infer<typeof ViatorProduct>;

// The parts of GET /products/{code} that the search reply lacks: the pricing type and the start points.
export const ViatorProductDetails = ViatorProduct.pick({ productCode: true, pricingInfo: true, logistics: true });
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
