import { type Listing, type ListingsReply, sampleListings, sampleNow, type Town, ukTowns } from "@app/shared";
import { expect, test } from "vitest";
import { pickPageState, pickPageView } from "./pick-page.logic";

const found = ukTowns().find((town) => town.slug === "leeds");
if (!found) throw new Error("Leeds is missing from ukTowns");
const leeds: Town = found;

function sample(id: string): Listing {
  const listing = sampleListings().find((one) => one.id === id);
  if (!listing) throw new Error(`${id} is missing from the sample listings`);
  return listing;
}
const ghosts = sample("lds-ghosts-lantern-walk");
const view = (listing: Listing) => pickPageView(listing, leeds, sampleNow);

const reply = (sources: ListingsReply["sources"]): ListingsReply => ({
  listings: sampleListings(),
  fetchedAt: sampleNow,
  sources,
});

test("shows a pick that is listed, even when a source failed", () => {
  expect(pickPageState(reply({ skiddle: "ok", viator: "ok" }), ghosts.id)).toEqual({ kind: "full", listing: ghosts });
  expect(pickPageState(reply({ skiddle: "failed", viator: "ok" }), ghosts.id).kind).toBe("full");
});

test("a missing pick is gone only when every source that is on answered", () => {
  expect(pickPageState(reply({ skiddle: "ok", viator: "ok" }), "skiddle-1").kind).toBe("gone");
  expect(pickPageState(reply({ skiddle: "ok", viator: "off" }), "skiddle-1").kind).toBe("gone");
  expect(pickPageState(reply({ skiddle: "failed", viator: "ok" }), "skiddle-1").kind).toBe("error");
  expect(pickPageState(null, "skiddle-1").kind).toBe("error");
});

test("says when, how much and where, as the app does", () => {
  expect(view(ghosts)).toMatchObject({
    title: "Ghosts of Old Leeds lantern walk",
    photo: ghosts.photo,
    labels: [{ text: "Adults only" }, { text: "Outdoors" }],
    from: "From: Viator",
    when: "Today, 19:30",
    price: "£14",
    priceNote: "per adult",
    ages: "Ages 16 and over",
    place: "Meets outside Leeds Minster",
    venue: "Leeds Minster, City centre",
    bookLabel: "Book on Viator",
    bookUrl: ghosts.bookUrl,
    summary: "Today, 19:30 · £14 · Leeds Minster, City centre",
  });
});

test("does not repeat the venue or a price note already in the price, and says when a date is not set", () => {
  const plain = view({ ...ghosts, meetingPoint: null, priceGBP: 0, priceNote: "Free entry", start: null, end: null });
  expect(plain).toMatchObject({
    place: "Leeds Minster, City centre",
    venue: null,
    price: "Free entry",
    priceNote: null,
    when: "Date not confirmed yet",
  });
});

test("the app button carries the pick's id and the town", () => {
  expect(view(ghosts).appUrl).toBe("sidequest-v2://listing/lds-ghosts-lantern-walk?town=leeds");
  expect(view({ ...ghosts, id: "viator-a/b?c" }).appUrl).toBe("sidequest-v2://listing/viator-a%2Fb%3Fc?town=leeds");
});
