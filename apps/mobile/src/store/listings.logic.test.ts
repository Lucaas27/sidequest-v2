import { sampleListings } from "@app/shared";
import {
  keptListingsKey,
  listingsStatus,
  listingsUrl,
  rememberListings,
  savedCopies,
  savedListingsKey,
  withSaved,
} from "./listings.logic";

test("asks for 25 km around the point, with or without a trailing slash on the address", () => {
  const point = { lat: 53.7997, lng: -1.5492 };
  expect(listingsUrl("https://api.example.com", point)).toBe(
    "https://api.example.com/listings?lat=53.7997&lng=-1.5492&km=25",
  );
  expect(listingsUrl("https://api.example.com/", point, 10)).toBe(
    "https://api.example.com/listings?lat=53.7997&lng=-1.5492&km=10",
  );
});

test("keeps each town's reply under its own key", () => {
  expect(keptListingsKey("leeds")).not.toBe(keptListingsKey("york"));
});

test("listings on hand are ready; without them a failure is an error, otherwise loading", () => {
  expect(listingsStatus([], true)).toBe("ready");
  expect(listingsStatus(sampleListings(), true)).toBe("ready");
  expect(listingsStatus(undefined, false)).toBe("loading");
  expect(listingsStatus(undefined, true)).toBe("error");
});

test("remembers every listing seen, and a newer copy replaces an older one", () => {
  const [a, b] = sampleListings();
  if (!a || !b) throw new Error("sample listings missing");
  const first = rememberListings(new Map(), [a]);
  const second = rememberListings(first, [{ ...a, title: "Changed" }, b]);
  expect(first.get(a.id)?.title).toBe(a.title);
  expect(second.get(a.id)?.title).toBe("Changed");
  expect(second.get(b.id)).toBe(b);
});

describe("savedCopies", () => {
  const [a, b, c] = sampleListings();
  it("keeps saved order, prefers the copy seen this session and drops unsaved ones", () => {
    const newerA = { ...a, title: "Newer" };
    const out = savedCopies([b.id, a.id], new Map([[a.id, newerA]]), [a, b, c]);
    expect(out.map((l) => l.title)).toEqual([b.title, "Newer"]);
  });
  it("leaves out a saved id with no copy anywhere", () => {
    expect(savedCopies(["nowhere"], new Map(), [a])).toEqual([]);
  });
});

describe("withSaved", () => {
  const [a, b] = sampleListings();
  it("adds saved copies the latest listings no longer hold, once", () => {
    expect(withSaved([a], [a, b]).map((l) => l.id)).toEqual([a.id, b.id]);
  });
});
