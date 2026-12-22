import { Listing, type SkiddleEvent, SkiddleSearchReply } from "@app/shared";
import { describe, expect, it } from "vitest";
import recorded from "./skiddle.fixture.json";
import { skiddleToListing } from "./skiddle.logic.ts";

// skiddle.fixture.json holds events recorded from Skiddle's events search on 2026-12-21 (venue phone numbers removed).
const reply = SkiddleSearchReply.parse(recorded);
const now = new Date("2026-12-21T18:00:00Z");
const options = { affiliateTag: "test-tag", now };

function recordedEvent(id: string): SkiddleEvent {
  const event = reply.results.find((e) => e.id === id);
  if (!event) throw new Error(`no recorded event ${id}`);
  return event;
}
function listingFor(event: SkiddleEvent): Listing {
  const listing = skiddleToListing(event, options);
  if (!listing) throw new Error(`event ${event.id} was left out`);
  return listing;
}

const freeGig = recordedEvent("42645257");
const rangeGig = recordedEvent("41999910");
const festival = recordedEvent("42264908");
const kids = recordedEvent("43009062");
const driveInFilm = recordedEvent("43189131");
const cinemaNight = recordedEvent("43246675");
const summerFestival = recordedEvent("43238530");
const sportTalk = recordedEvent("43230796");

describe("skiddleToListing", () => {
  it("turns every recorded event that is not a film into a valid listing", () => {
    const listings = reply.results.map((e) => skiddleToListing(e, options)).filter((l) => l !== null);
    expect(listings).toHaveLength(6);
    for (const listing of listings) {
      expect(() => Listing.parse(listing)).not.toThrow();
      expect(listing.source).toBe("skiddle");
    }
  });

  it("makes a free gig a listing labelled Free at £0", () => {
    const listing = listingFor(freeGig);
    expect(listing).toMatchObject({
      id: "skiddle-42645257",
      title: "Spend Boxing Night with Ebie Isaacs",
      priceGBP: 0,
      priceFrom: false,
      priceNote: null,
      start: "2026-12-26T19:00:00+00:00",
      end: "2026-12-26T23:45:00+00:00",
      dateConfirmed: true,
      recurring: null,
      venue: "Jaydees Sports And Function Suites",
      area: "St Helens",
      lat: 53.4671686,
      lng: -2.6917789,
      moods: ["lively"],
      outdoor: false,
      ages: "Ages 18 and over",
    });
    expect(listing.labels).toContain("free");
    expect(listing.labels).toContain("adultsOnly");
  });

  it("reads 'free' and '0' in the entry price as free", () => {
    for (const entryprice of ["Free", "FREE ENTRY", "0", "0.00"]) {
      const listing = listingFor({ ...rangeGig, entryprice, ticketpricing: null });
      expect(listing.priceGBP).toBe(0);
      expect(listing.priceFrom).toBe(false);
      expect(listing.labels).toContain("free");
    }
  });

  it("leaves out film screenings and cinema nights", () => {
    expect(skiddleToListing(driveInFilm, options)).toBeNull();
    expect(skiddleToListing(cinemaNight, options)).toBeNull();
    expect(skiddleToListing({ ...rangeGig, venue: { ...rangeGig.venue, type: "Cinema" } }, options)).toBeNull();
    expect(skiddleToListing({ ...rangeGig, genres: [{ name: "Film" }] }, options)).toBeNull();
    expect(skiddleToListing({ ...rangeGig, genres: [{ name: null }] }, options)).not.toBeNull();
  });

  it("adds our affiliate tag to the book link", () => {
    const url = new URL(listingFor(freeGig).bookUrl);
    expect(url.origin).toBe("https://www.skiddle.com");
    expect(url.pathname).toBe(new URL(freeGig.link).pathname);
    expect(url.searchParams.get("sktag")).toBe("test-tag");
  });

  it("gives the lowest price as 'from' when the entry price is a range", () => {
    expect(listingFor(rangeGig)).toMatchObject({ priceGBP: 21.5, priceFrom: true, labels: [], area: "Blackburn" });
  });

  it("uses Skiddle's ticket prices when there is no entry price", () => {
    const listing = listingFor(festival);
    expect(listing).toMatchObject({ priceGBP: 10, priceFrom: true, ages: "Ages 14 and over", outdoor: true });
    expect(listing.labels).not.toContain("adultsOnly");
    expect(listing.labels).not.toContain("free");
    expect(listing.moods).toContain("outdoorsy");
    expect(listingFor(sportTalk)).toMatchObject({ priceGBP: 5, priceFrom: false, outdoor: true, ages: null });
  });

  it("marks kids' events as family and familyFun", () => {
    const listing = listingFor(kids);
    expect(listing.labels).toEqual(["family"]);
    expect(listing.moods).toContain("familyFun");
    expect(listing.venue).toBe("The Loft Cleckheaton");
  });

  it("gives summer times the UK summer offset", () => {
    expect(listingFor(summerFestival)).toMatchObject({
      start: "2027-06-05T12:30:00+01:00",
      end: "2027-06-05T23:00:00+01:00",
    });
  });

  it("shows an event without a start time as dates not confirmed", () => {
    const listing = listingFor({ ...rangeGig, startdate: null, enddate: "2026-12-30T21:30:00+00:00" });
    expect(listing).toMatchObject({ dateConfirmed: false, start: null, end: null });
  });

  it("drops an end time that comes before the start", () => {
    expect(listingFor({ ...rangeGig, enddate: "2026-12-30T10:00:00+00:00" }).end).toBeNull();
  });

  it("sets addedAt to now in UK time", () => {
    expect(listingFor(freeGig).addedAt).toBe("2026-12-21T18:00:00+00:00");
  });

  it("uses the title when the description is empty", () => {
    expect(listingFor({ ...freeGig, description: "  " }).description).toBe("Spend Boxing Night with Ebie Isaacs");
  });

  it("leaves out events without coordinates", () => {
    for (const venue of [
      { ...freeGig.venue, latitude: null, longitude: null },
      { ...freeGig.venue, latitude: undefined },
      { ...freeGig.venue, latitude: "", longitude: "" },
      { ...freeGig.venue, latitude: 0, longitude: 0 },
    ]) {
      expect(skiddleToListing({ ...freeGig, venue }, options)).toBeNull();
    }
  });

  it("reads coordinates written as text", () => {
    const venue = { ...freeGig.venue, latitude: "53.4671686", longitude: "-2.6917789" };
    expect(listingFor({ ...freeGig, venue })).toMatchObject({ lat: 53.4671686, lng: -2.6917789 });
  });

  it("uses an https photo and leaves out events without one", () => {
    expect(listingFor(freeGig).photo).toBe(freeGig.xlargeimageurl);
    const httpOnly = { ...freeGig, xlargeimageurl: "", largeimageurl: "http://example.com/a.jpg", imageurl: null };
    expect(skiddleToListing(httpOnly, options)).toBeNull();
  });

  it("leaves out cancelled events and events with no price at all", () => {
    expect(skiddleToListing({ ...freeGig, cancelled: "1" }, options)).toBeNull();
    expect(skiddleToListing({ ...rangeGig, entryprice: "From ", ticketpricing: null }, options)).toBeNull();
  });
});
