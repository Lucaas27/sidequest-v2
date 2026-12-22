import {
  defaultFilters,
  exploreSections,
  Listing,
  matchesDay,
  priceText,
  ukTowns,
  ViatorLocation,
  ViatorLocationsReply,
  ViatorProductsReply,
  ViatorSchedule,
} from "@app/shared";
import { describe, expect, it } from "vitest";
import ViatorSchedulesFixture from "./fixtures/viator-leeds-schedules.json";
import locationsJson from "./fixtures/viator-locations-bulk.json";
import productsJson from "./fixtures/viator-products-search.json";
import {
  nextStart,
  startPostcode,
  viatorDestinationFor,
  viatorDestinations,
  viatorStop,
  viatorStopRefs,
  viatorToListing,
} from "./viator.logic.ts";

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

// Recorded from Viator's test service on 2026-12-21 for the Leeds products (prices and opening hours removed).
const schedules = ViatorSchedulesFixture.map((s) => ViatorSchedule.parse(s));

function scheduleOf(code: string) {
  const found = schedules.find((s) => s.productCode === code);
  if (!found) throw new Error(`no recorded schedule ${code}`);
  return found;
}

describe("nextStart", () => {
  // Monday 21 December 2026, 09:00 UK time.
  const monday = "2026-12-21T09:00:00+00:00";

  it("gives a tour that runs every Saturday next Saturday's start time, as a weekly listing", () => {
    // Leeds Ghost Walk: Saturdays at 11:00 since 2019, with no end date.
    expect(nextStart(scheduleOf("172733P1"), monday)).toEqual({
      start: "2026-12-26T11:00:00+00:00",
      recurring: { every: "week", day: "sat", time: "11:00" },
    });
  });

  it("gives the same Saturday when it is Saturday morning, and the next one once it has started", () => {
    const tour = scheduleOf("172733P1");
    expect(nextStart(tour, "2026-12-26T10:59:00+00:00")?.start).toBe("2026-12-26T11:00:00+00:00");
    expect(nextStart(tour, "2026-12-26T11:00:00+00:00")?.start).toBe("2027-01-02T11:00:00+00:00");
  });

  it("writes summer start times with the summer offset", () => {
    expect(nextStart(scheduleOf("172733P1"), "2027-06-14T09:00:00+01:00")?.start).toBe("2027-06-19T11:00:00+01:00");
  });

  it("skips dates Viator marks as sold out and is not weekly when it runs on two days", () => {
    // Runs Fridays and Saturdays at 18:30 and 20:00; Christmas Day and Boxing Day are sold out.
    expect(nextStart(scheduleOf("460391P3"), "2026-12-24T09:00:00+00:00")).toEqual({
      start: "2027-01-01T18:30:00+00:00",
      recurring: null,
    });
  });

  it("gives null when there is no start within 14 days", () => {
    // The tour moved to start on 10 January 2027, more than 14 days after Monday 21 December.
    const ended = ViatorSchedule.parse({
      ...scheduleOf("172733P1"),
      bookableItems: scheduleOf("172733P1").bookableItems.map((b) => ({
        ...b,
        seasons: b.seasons.map((s) => ({ ...s, startDate: "2027-01-10" })),
      })),
    });
    expect(nextStart(ended, monday)).toBeNull();
  });

  it("gives null for a product that is open all day rather than starting at set times", () => {
    expect(nextStart(scheduleOf("3891P93"), monday)).toBeNull();
    expect(nextStart(scheduleOf("450425P4"), monday)).toBeNull();
  });

  it("gives null for a schedule with nothing bookable", () => {
    expect(nextStart(ViatorSchedule.parse({ productCode: "X", bookableItems: [] }), monday)).toBeNull();
  });
});

describe("viatorToListing with a schedule", () => {
  const walk = product("265520P3");
  const parliamentSquareAt = { lat: 51.500729, lng: -0.127341 };

  it("dates a tour that runs every Saturday and ends it after its length", () => {
    const saturdays = { ...scheduleOf("172733P1"), productCode: walk.productCode };
    const l = Listing.parse(
      viatorToListing({ ...walk, duration: { fixedDurationInMinutes: 120 } }, parliamentSquare, {
        now,
        schedule: saturdays,
      }),
    );
    expect(l.dateConfirmed).toBe(true);
    expect(l.start).toBe("2026-12-26T11:00:00+00:00");
    expect(l.end).toBe("2026-12-26T13:00:00+00:00");
    expect(l.recurring).toEqual({ every: "week", day: "sat", time: "11:00" });
    // It shows under This weekend and Every week, not under 'Dates not confirmed'.
    const weekend = exploreSections([l], { ...defaultFilters, day: "weekend" }, parliamentSquareAt, now);
    expect(weekend.results.map((r) => r.id)).toEqual([l.id]);
    expect(weekend.datesNotConfirmed).toEqual([]);
    expect(matchesDay(l, "everyWeek", now)).toBe(true);
    expect(matchesDay(l, "today", now)).toBe(false);
  });

  it("leaves the end open when the length varies", () => {
    const saturdays = { ...scheduleOf("172733P1"), productCode: walk.productCode };
    const varies = { ...walk, duration: { variableDurationFromMinutes: 120, variableDurationToMinutes: 360 } };
    const l = viatorToListing(varies, parliamentSquare, { now, schedule: saturdays });
    expect(l?.start).toBe("2026-12-26T11:00:00+00:00");
    expect(l?.end).toBeNull();
  });

  it("keeps a product with no dates under 'Dates not confirmed'", () => {
    for (const schedule of [scheduleOf("3891P93"), undefined]) {
      const l = Listing.parse(viatorToListing(walk, parliamentSquare, { now, schedule }));
      expect(l.dateConfirmed).toBe(false);
      expect(l.start).toBeNull();
      expect(l.end).toBeNull();
      expect(l.recurring).toBeNull();
      const sections = exploreSections([l], { ...defaultFilters, day: "weekend" }, parliamentSquareAt, now);
      expect(sections.datesNotConfirmed.map((d) => d.id)).toEqual([l.id]);
      expect(sections.results).toEqual([]);
    }
  });
});

describe("viatorStopRefs", () => {
  const at = (ref: string) => ({ location: { ref } });

  it("gives the stops of each kind of tour, without places it only drives past", () => {
    expect(
      viatorStopRefs({
        itineraryItems: [
          { pointOfInterestLocation: at("PAST"), passByWithoutStopping: true },
          { pointOfInterestLocation: at("A"), passByWithoutStopping: false },
          {},
          { pointOfInterestLocation: at("B") },
        ],
      }),
    ).toEqual(["A", "B"]);
    expect(viatorStopRefs({ days: [{ items: [{ pointOfInterestLocation: at("A") }] }, {}] })).toEqual(["A"]);
    expect(viatorStopRefs({ activityInfo: at("A"), pointsOfInterest: [{ ref: "B" }] })).toEqual(["A", "B"]);
    expect(viatorStopRefs({ routes: [{ stops: [{ stopLocation: { ref: "A" } }] }] })).toEqual(["A"]);
    expect(viatorStopRefs(undefined)).toEqual([]);
  });

  it("gives at most 15, so 30 tours fit in one places call of 500", () => {
    const itineraryItems = Array.from({ length: 40 }, (_, i) => ({ pointOfInterestLocation: at(`P${i}`) }));
    expect(viatorStopRefs({ itineraryItems })).toHaveLength(15);
  });
});

describe("viatorStop", () => {
  const london = { lat: 51.5074, lng: -0.1278 };
  const tower = locations.find((l) => l.name === "Tower of London");
  const google = locations.find((l) => l.provider === "GOOGLE");
  const stonehenge = ViatorLocation.parse({
    provider: "TRIPADVISOR",
    reference: "STONEHENGE",
    name: "Stonehenge",
    center: { latitude: 51.1789, longitude: -1.8262 },
  });
  const places = new Map([tower, google, stonehenge].flatMap((l) => (l ? [[l.reference, l] as const] : [])));
  const visits = (...refs: (string | undefined)[]) => ({
    ...product("265520P3"),
    itinerary: { pointsOfInterest: refs.map((ref) => ({ ref: ref ?? "" })) },
  });

  it("picks the first stop with coordinates near the town", () => {
    expect(viatorStop(visits(google?.reference, "STONEHENGE", tower?.reference), places, london)?.name).toBe(
      "Tower of London",
    );
  });

  it("gives nothing when no stop is near the town or has coordinates", () => {
    expect(viatorStop(visits(google?.reference, "STONEHENGE"), places, london)).toBeUndefined();
    expect(viatorStop(product("265520P3"), places, london)).toBeUndefined();
  });

  it("places a tour with no usable meeting point at its stop, and says it is a visit", () => {
    const l = Listing.parse(viatorToListing(product("265520P3"), locationOf("265520P3"), { now, stop: tower }));
    expect(l).toMatchObject({ lat: 51.508026, lng: -0.076073, venue: "Tower of London", approxPlace: true });
    expect(l.meetingPoint).toBe("Visits Tower of London");
  });

  it("keeps the real meeting point when it has coordinates", () => {
    const l = Listing.parse(viatorToListing(product("265520P3"), parliamentSquare, { now, stop: tower }));
    expect(l.meetingPoint).toBe("Parliament Square");
    expect(l.approxPlace).toBeUndefined();
  });
});

describe("startPostcode", () => {
  const saying = (description?: string) => ({
    ...product("265520P3"),
    logistics: { start: [{ location: { ref: "LOC-1" }, ...(description === undefined ? {} : { description }) }] },
  });

  it("finds the postcode in the meeting point's words, however it is written", () => {
    expect(startPostcode(saying("9 St Stephens Street, Bristol BS1 1EE"))).toBe("BS1 1EE");
    expect(startPostcode(saying("Bike tours meet at 189 Hercules Road, London, SE17LD."))).toBe("SE1 7LD");
    expect(startPostcode(saying("Angel Meadow, m60 0ag."))).toBe("M60 0AG");
  });

  it("gives nothing when there is no postcode", () => {
    expect(startPostcode(saying("Meet by the castle gates at 10am"))).toBeUndefined();
    expect(startPostcode(saying())).toBeUndefined();
    expect(startPostcode({ ...product("265520P3"), logistics: undefined })).toBeUndefined();
  });
});

describe("viatorStop and vague places", () => {
  it("skips a stop that is only a town or a region, and takes the next one", () => {
    const place = (reference: string, name: string) =>
      ViatorLocation.parse({ provider: "TRIPADVISOR", reference, name, center: { latitude: 53.96, longitude: -1.08 } });
    const places = new Map(
      [place("A", "Yorkshire"), place("B", "York"), place("C", "York City Walls")].map((l) => [l.reference, l]),
    );
    const visits = (...refs: string[]) => ({
      ...product("265520P3"),
      itinerary: { pointsOfInterest: refs.map((ref) => ({ ref })) },
    });
    const york = { lat: 53.96, lng: -1.0873 };
    expect(viatorStop(visits("A", "B", "C"), places, york)?.name).toBe("York City Walls");
    expect(viatorStop(visits("A", "B"), places, york)).toBeUndefined();
  });
});
