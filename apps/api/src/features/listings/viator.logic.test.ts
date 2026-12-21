import { Listing, priceText, ukTowns, ViatorLocation, ViatorLocationsReply, ViatorProductsReply } from "@app/shared";
import { describe, expect, it } from "vitest";
import locationsJson from "./fixtures/viator-locations-bulk.json";
import productsJson from "./fixtures/viator-products-search.json";
import { viatorDestinationFor, viatorDestinations, viatorToListing } from "./viator.logic.ts";

// Recorded from Viator's test service (London, prices in GBP). The products' pricingInfo and logistics
// come from the product details reply for the same product code.
const products = ViatorProductsReply.parse(productsJson).products;
const locations = ViatorLocationsReply.parse(locationsJson).locations;

const now = "2026-12-21T09:00:00+00:00";

function product(code: string) {
  const found = products.find((p) => p.productCode === code);
  if (!found) throw new Error(`no recorded product ${code}`);
  return found;
}

function locationOf(code: string) {
  const ref = product(code).logistics?.start?.[0]?.location.ref;
  return locations.find((l) => l.reference === ref);
}

// Viator sent this tour's meeting point as a Google place without coordinates, so the test gives it
// one in the same shape Viator uses for Tripadvisor places: the statue in Parliament Square.
const parliamentSquare = ViatorLocation.parse({
  provider: "TRIPADVISOR",
  reference: "LOC-o0AXGEKPN4wJ9sIG0RAn5Cb1JrpqMigQI83OMbeoRnT+OqmvCFUq/nFHMaD83a7y",
  name: "Parliament Square",
  address: { street: "Parliament Square", administrativeArea: "London", countryCode: "GB", postcode: "SW1P 3BD" },
  center: { latitude: 51.500729, longitude: -0.127341 },
});

describe("viatorToListing", () => {
  it("turns a walking tour into an outdoor listing priced 'From' in pounds", () => {
    const walk = product("265520P3");
    const listing = viatorToListing(walk, parliamentSquare, { now });

    expect(listing).not.toBeNull();
    const l = Listing.parse(listing);
    expect(l.id).toBe("viator-265520P3");
    expect(l.source).toBe("viator");
    expect(l.title).toBe(walk.title);
    expect(l.outdoor).toBe(true);
    expect(l.moods).toContain("outdoorsy");
    expect(l.moods).toContain("cultured");
    expect(l.priceGBP).toBe(79);
    expect(l.priceFrom).toBe(true);
    expect(l.priceNote).toBe("per adult");
    expect(priceText(l)).toBe("From £79");
    expect(l.bookUrl).toBe(walk.productUrl);
    expect(l.lat).toBe(51.500729);
    expect(l.lng).toBe(-0.127341);
    expect(l.meetingPoint).toBe("Parliament Square");
    expect(l.venue).toBe("Parliament Square");
    expect(l.area).toBe("London");
    expect(l.dateConfirmed).toBe(false);
    expect(l.start).toBeNull();
    expect(l.end).toBeNull();
    expect(l.addedAt).toBe(now);
  });

  it("picks the largest https photo", () => {
    const walk = product("265520P3");
    const l = viatorToListing(walk, parliamentSquare, { now });
    const sizes = walk.images.flatMap((i) => i.variants).filter((v) => v.url.startsWith("https://"));
    const largest = Math.max(...sizes.map((v) => v.width * v.height));
    const chosen = sizes.find((v) => v.url === l?.photo);
    expect(chosen).toBeDefined();
    expect((chosen?.width ?? 0) * (chosen?.height ?? 0)).toBe(largest);
  });

  it("turns recorded indoor experiences into listings that pass Listing.parse", () => {
    for (const code of ["3251TOW", "390319P1"]) {
      const listing = viatorToListing(product(code), locationOf(code), { now });
      expect(listing, code).not.toBeNull();
      const l = Listing.parse(listing);
      expect(l.outdoor, code).toBe(false);
      expect(l.moods, code).toContain("cultured");
      expect(l.priceFrom).toBe(true);
    }
    const frameless = Listing.parse(viatorToListing(product("390319P1"), locationOf("390319P1"), { now }));
    expect(frameless.priceGBP).toBe(29.5);
    expect(priceText(frameless)).toBe("From £29.50");
    expect(frameless.meetingPoint).toBe("Frameless, 6 Marble Arch");
    expect(frameless.lat).toBe(51.513638);
  });

  it("leaves out a product with no start location", () => {
    const pickup = product("2452POTTER");
    expect(pickup.logistics).toBeUndefined();
    expect(viatorToListing(pickup, undefined, { now })).toBeNull();
  });

  it("leaves out a product whose start location has no coordinates", () => {
    expect(viatorToListing(product("265520P3"), locationOf("265520P3"), { now })).toBeNull();
  });

  it("leaves out a product with no https photo", () => {
    const walk = product("265520P3");
    const noPhoto = {
      ...walk,
      images: walk.images.map((i) => ({
        ...i,
        variants: i.variants.map((v) => ({ ...v, url: v.url.replace("https://", "http://") })),
      })),
    };
    expect(viatorToListing(noPhoto, parliamentSquare, { now })).toBeNull();
    expect(viatorToListing({ ...walk, images: [] }, parliamentSquare, { now })).toBeNull();
  });

  it("adds no 'per adult' note when the price is for a group", () => {
    const walk = product("265520P3");
    const l = viatorToListing({ ...walk, pricingInfo: { type: "UNIT_PRICED" } }, parliamentSquare, { now });
    expect(l?.priceNote).toBeNull();
  });
});

describe("viatorDestinationFor", () => {
  it("picks the Viator destination of the nearest town", () => {
    expect(viatorDestinationFor({ lat: 53.7997, lng: -1.5492 })).toBe("26342"); // Leeds
    expect(viatorDestinationFor({ lat: 51.5, lng: -0.12 })).toBe("737"); // London
    expect(viatorDestinationFor({ lat: 55.95, lng: -3.19 })).toBe("739"); // Edinburgh
  });

  it("uses a close-by destination for a town Viator has none for", () => {
    expect(viatorDestinationFor({ lat: 53.795, lng: -1.7594 })).toBe("26342"); // Bradford uses Leeds
    expect(viatorDestinationFor({ lat: 52.587, lng: -2.1288 })).toBe("22776"); // Wolverhampton uses Birmingham
  });

  it("gives null when the nearest town has no destination at all", () => {
    expect(viatorDestinationFor({ lat: 53.7676, lng: -0.3274 })).toBeNull(); // Hull
  });

  it("only names towns that are in ukTowns", () => {
    const slugs = ukTowns().map((t) => t.slug);
    for (const slug of Object.keys(viatorDestinations)) expect(slugs).toContain(slug);
  });
});
