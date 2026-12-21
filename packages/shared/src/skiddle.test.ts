import { describe, expect, it } from "vitest";
import { SkiddleSearchReply } from "./skiddle.ts";

const event = {
  id: "42645257",
  EventCode: "LIVE",
  eventname: "A gig",
  cancelled: "0",
  venue: { id: 1, name: "A venue", town: "Manchester", latitude: 53.48, longitude: -2.24, rating: 0 },
  imageurl: "https://example.com/a_th.jpg",
  largeimageurl: "https://example.com/a.jpg",
  link: "https://www.skiddle.com/whats-on/Manchester/A-venue/A-gig/42645257/",
  date: "2026-12-26",
  startdate: "2026-12-26T19:00:00+00:00",
  enddate: "2026-12-26T23:00:00+00:00",
  description: "Live music.",
  minage: "18",
  ticketpricing: { minPrice: 0, maxPrice: 0 },
  entryprice: "",
  genres: [{ genreid: "1", name: "Rock" }],
  hotSeller: false,
};

describe("SkiddleSearchReply", () => {
  it("reads a search reply and keeps fields it does not know", () => {
    const reply = SkiddleSearchReply.parse({ error: 0, totalcount: "1", pagecount: 1, results: [event] });
    expect(reply.results[0]?.id).toBe("42645257");
    expect(reply.results[0]?.venue.latitude).toBe(53.48);
    expect((reply.results[0] as Record<string, unknown>).hotSeller).toBe(false);
  });

  it("turns a number id into text and accepts missing optional fields", () => {
    const { ticketpricing, minage, genres, enddate, ...rest } = event;
    const reply = SkiddleSearchReply.parse({ error: 0, results: [{ ...rest, id: 42645257, ticketpricing: null }] });
    expect(reply.results[0]?.id).toBe("42645257");
    expect(reply.results[0]?.ticketpricing).toBeNull();
  });

  it("accepts a venue without coordinates, so the conversion can drop it", () => {
    const reply = SkiddleSearchReply.parse({
      error: 0,
      results: [{ ...event, venue: { name: "Somewhere", latitude: null, longitude: null } }],
    });
    expect(reply.results[0]?.venue.latitude).toBeNull();
  });

  it("refuses a reply without results", () => {
    expect(SkiddleSearchReply.safeParse({ error: 1, errormessage: "bad key" }).success).toBe(false);
  });
});
