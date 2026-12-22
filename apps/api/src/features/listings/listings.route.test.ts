import { env } from "cloudflare:workers";
import { ListingsReply } from "@app/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../../index.ts";
import forecast from "./fixtures/open-meteo-forecast.json";
import viatorDetails from "./fixtures/viator-leeds-details.json";
import viatorLocations from "./fixtures/viator-leeds-locations.json";
import viatorSchedules from "./fixtures/viator-leeds-schedules.json";
import viatorSearch from "./fixtures/viator-leeds-search.json";
import { listingsRoute } from "./listings.route.ts";
import recorded from "./skiddle.fixture.json";

// A stand-in for the outside world: answers every call with a recorded Skiddle reply and remembers the addresses.
function standInFetch(reply: () => Response = () => Response.json(recorded)) {
  const calls: URL[] = [];
  const fetch = (async (input: RequestInfo | URL) => {
    calls.push(new URL(input instanceof Request ? input.url : String(input)));
    return reply();
  }) as typeof globalThis.fetch;
  return { fetch, calls };
}

type Call = { url: URL; method: string; body: unknown; headers: Headers };

// A reply from Open-Meteo with no hours, so tests that are not about weather see no forecasts.
const noHours = { latitude: 0, longitude: 0, hourly: { time: [], temperature_2m: [], weather_code: [] } };

// A stand-in for Skiddle, Viator and Open-Meteo together. Each answers with its recorded Leeds replies (Open-Meteo
// with no hours) unless a test hands in its own answer. Viator's recorded replies come from its test service.
function providersFetch(
  answers: {
    skiddle?: () => Response;
    viator?: (url: URL) => Response | undefined;
    weather?: () => Response;
    postcodes?: () => Response;
  } = {},
) {
  const calls: Call[] = [];
  const fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const body = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
    calls.push({ url, method: init?.method ?? "GET", body, headers: new Headers(init?.headers) });
    if (url.hostname === "www.skiddle.com") return answers.skiddle?.() ?? Response.json(recorded);
    if (url.hostname === "api.open-meteo.com") return answers.weather?.() ?? Response.json(noHours);
    if (url.hostname === "api.postcodes.io") return answers.postcodes?.() ?? Response.json({ status: 200, result: [] });
    const own = answers.viator?.(url);
    if (own) return own;
    if (url.pathname.endsWith("/products/search")) return Response.json(viatorSearch);
    if (url.pathname.endsWith("/locations/bulk")) return Response.json(viatorLocations);
    if (url.pathname.includes("/availability/schedules/")) {
      const schedule = viatorSchedules.find((s) => s.productCode === url.pathname.split("/").pop());
      return schedule ? Response.json(schedule) : new Response("not found", { status: 404 });
    }
    const code = url.pathname.split("/").pop();
    const details = viatorDetails.find((d) => d.productCode === code);
    return details ? Response.json(details) : new Response("not found", { status: 404 });
  }) as typeof globalThis.fetch;
  const viatorCalls = () => calls.filter((c) => c.url.hostname === "viator.test");
  return { fetch, calls, viatorCalls };
}

const viator = { key: "viator-test-key", baseUrl: "https://viator.test/partner" };
// Harlow Carr, the one recorded Viator place with coordinates, is about 20 km from the centre of Leeds.
const leedsWide = "/listings?lat=53.7997&lng=-1.5492&km=25";

let cacheCount = 0;
// Each test gets its own real Workers cache, so one test's saved reply never answers another.
async function freshCache() {
  cacheCount += 1;
  return caches.open(`listings-test-${cacheCount}`);
}

const leeds = "/listings?lat=53.7997&lng=-1.5492&km=10";
const now = () => new Date("2026-12-21T18:00:00Z");

afterEach(() => {
  vi.restoreAllMocks();
});

describe("GET /listings", () => {
  it("gives real Skiddle events near Leeds in start-time order", async () => {
    const { fetch, calls } = standInFetch();
    const route = listingsRoute({ key: "test-key", affiliateTag: "test-tag", fetch, cache: await freshCache(), now });
    const res = await route.request(leeds);
    expect(res.status).toBe(200);
    const reply = ListingsReply.parse(await res.json());
    expect(reply.sources).toEqual({ skiddle: "ok", viator: "off" });
    expect(reply.fetchedAt).toBe("2026-12-21T18:00:00+00:00");
    expect(reply.listings).toHaveLength(6);
    const starts = reply.listings.map((l) => Date.parse(l.start ?? ""));
    expect(starts).toEqual([...starts].sort((a, b) => a - b));
    expect(reply.listings[0]?.bookUrl).toContain("sktag=test-tag");

    expect(calls).toHaveLength(1);
    const asked = calls[0];
    expect(asked?.origin + (asked?.pathname ?? "")).toBe("https://www.skiddle.com/api/v1/events/search/");
    expect(asked?.searchParams.get("latitude")).toBe("53.7997");
    expect(asked?.searchParams.get("longitude")).toBe("-1.5492");
    expect(asked?.searchParams.get("radius")).toBe("6.2");
    expect(asked?.searchParams.get("api_key")).toBe("test-key");
  });

  it("lets the web version of the app read the reply, fresh and from the cache", async () => {
    const { fetch } = standInFetch();
    const route = listingsRoute({ key: "test-key", affiliateTag: "", fetch, cache: await freshCache(), now });
    const origin = { headers: { Origin: "http://localhost:8081" } };
    const fresh = await route.request(leeds, origin);
    expect(fresh.headers.get("access-control-allow-origin")).toBe("*");
    const saved = await route.request(leeds, origin);
    expect(saved.headers.get("access-control-allow-origin")).toBe("*");
    expect(ListingsReply.parse(await saved.json()).listings).toHaveLength(6);
  });

  it("never sends the Skiddle key back to the phone", async () => {
    const { fetch } = standInFetch();
    const route = listingsRoute({ key: "secret-key-123", affiliateTag: "", fetch, cache: await freshCache(), now });
    const text = await (await route.request(leeds)).text();
    expect(text).not.toContain("secret-key-123");
  });

  it("says Skiddle is off and gives no listings when there is no key", async () => {
    const { fetch, calls } = standInFetch();
    const error = vi.spyOn(console, "error");
    const route = listingsRoute({ key: undefined, affiliateTag: "", fetch, cache: await freshCache(), now });
    const res = await route.request(leeds);
    expect(res.status).toBe(200);
    const reply = ListingsReply.parse(await res.json());
    expect(reply).toMatchObject({ listings: [], sources: { skiddle: "off", viator: "off" } });
    expect(calls).toHaveLength(0);
    expect(error).not.toHaveBeenCalled();
  });

  it("says Skiddle failed, with a warning and no error line, when Skiddle answers badly", async () => {
    const { fetch } = standInFetch(() => new Response("busy", { status: 503 }));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const error = vi.spyOn(console, "error");
    const route = listingsRoute({ key: "test-key", affiliateTag: "", fetch, cache: await freshCache(), now });
    const res = await route.request(leeds);
    expect(res.status).toBe(200);
    const reply = ListingsReply.parse(await res.json());
    expect(reply).toMatchObject({ listings: [], sources: { skiddle: "failed" } });
    expect(warn).toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  });

  it("says Skiddle failed when its reply has the wrong shape or an error flag", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    for (const body of [{ nothing: true }, { error: 1, errormessage: "Invalid api key", results: [] }]) {
      const { fetch } = standInFetch(() => Response.json(body));
      const route = listingsRoute({ key: "test-key", affiliateTag: "", fetch, cache: await freshCache(), now });
      const reply = ListingsReply.parse(await (await route.request(leeds)).json());
      expect(reply.sources.skiddle).toBe("failed");
    }
  });

  it("does not keep a failed reply, so the next call tries Skiddle again", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    let fail = true;
    const { fetch, calls } = standInFetch(() =>
      fail ? new Response("busy", { status: 503 }) : Response.json(recorded),
    );
    const route = listingsRoute({ key: "test-key", affiliateTag: "", fetch, cache: await freshCache(), now });
    await route.request(leeds);
    fail = false;
    const reply = ListingsReply.parse(await (await route.request(leeds)).json());
    expect(reply.sources.skiddle).toBe("ok");
    expect(calls).toHaveLength(2);
  });

  it("keeps a reply for nearby points with the same distance, rounded to 2 decimals", async () => {
    const { fetch, calls } = standInFetch();
    const route = listingsRoute({ key: "test-key", affiliateTag: "", fetch, cache: await freshCache(), now });
    const first = await route.request(leeds);
    const again = await route.request("/listings?lat=53.8012&lng=-1.5481&km=10");
    expect(await again.json()).toEqual(await first.json());
    expect(calls).toHaveLength(1);
    expect(again.headers.get("cache-control")).toBe("public, max-age=1800");

    await route.request("/listings?lat=53.7997&lng=-1.5492&km=20");
    await route.request("/listings?lat=53.79&lng=-1.5492&km=10");
    expect(calls).toHaveLength(3);
  });

  it("answers 400 with a clear message for a bad point", async () => {
    const { fetch, calls } = standInFetch();
    const route = listingsRoute({ key: "test-key", affiliateTag: "", fetch, cache: await freshCache(), now });
    for (const path of [
      "/listings?lat=abc&lng=-1.5492&km=10",
      "/listings?lat=&lng=-1.5492&km=10",
      "/listings?lat=95&lng=-1.5492&km=10",
      "/listings?lat=53.7997&lng=-1.5492",
      "/listings?lat=53.7997&lng=-1.5492&km=80",
    ]) {
      const res = await route.request(path);
      expect(res.status, path).toBe(400);
      expect(await res.json()).toMatchObject({
        error: "bad_query",
        message: "Send lat (-90 to 90), lng (-180 to 180) and km (1 to 50) as numbers.",
      });
    }
    expect(calls).toHaveLength(0);
  });
});

// The recorded Skiddle reply with its festival moved to tomorrow 14:00, beside the indoor kids' show at the same hour.
const withFestivalTomorrow = {
  ...recorded,
  results: recorded.results.map((e) =>
    e.id === "42264908" ? { ...e, date: "2026-12-22", startdate: "2026-12-22T14:00:00+00:00", enddate: null } : e,
  ),
};

// Answers Skiddle with the reply above and Open-Meteo with the recorded forecast, or with weather() when given.
function skiddleAndWeather(weather: () => Response = () => Response.json(forecast)) {
  return providersFetch({ skiddle: () => Response.json(withFestivalTomorrow), weather });
}

describe("GET /listings weather", () => {
  it("gives an outdoor listing tomorrow a forecast at its start hour, and an indoor one none", async () => {
    const { fetch, calls } = skiddleAndWeather();
    const route = listingsRoute({ key: "test-key", affiliateTag: "", fetch, cache: await freshCache(), now });
    const reply = ListingsReply.parse(await (await route.request(leeds)).json());
    const festival = reply.listings.find((l) => l.id === "skiddle-42264908");
    const kidsShow = reply.listings.find((l) => l.id === "skiddle-43009062");
    expect(festival?.outdoor).toBe(true);
    expect(festival?.forecast).toEqual({ tempC: 6.9, summary: "Mostly clear" });
    expect(kidsShow?.outdoor).toBe(false);
    expect(kidsShow?.start).toBe("2026-12-22T14:00:00+00:00");
    expect(kidsShow?.forecast).toBeUndefined();
    // Outdoor listings further than 7 days away get no forecast either.
    expect(reply.listings.find((l) => l.id === "skiddle-43238530")?.forecast).toBeUndefined();

    const asked = calls.filter((c) => c.url.hostname === "api.open-meteo.com").map((c) => c.url);
    expect(asked).toHaveLength(1);
    expect(asked[0]?.pathname).toBe("/v1/forecast");
    expect(asked[0]?.searchParams.get("latitude")).toBe("53.5");
    expect(asked[0]?.searchParams.get("longitude")).toBe("-2.2");
    expect(asked[0]?.searchParams.get("timezone")).toBe("Europe/London");
    expect(asked[0]?.searchParams.get("hourly")).toBe("temperature_2m,weather_code");
  });

  it("still gives the listings, without forecasts, when the weather service fails", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const error = vi.spyOn(console, "error");
    for (const weather of [
      () => new Response("busy", { status: 503 }),
      () => Response.json({ error: true, reason: "nope" }),
      () => {
        throw new TypeError("network down");
      },
    ]) {
      const { fetch } = skiddleAndWeather(weather);
      const route = listingsRoute({ key: "test-key", affiliateTag: "", fetch, cache: await freshCache(), now });
      const res = await route.request(leeds);
      expect(res.status).toBe(200);
      const reply = ListingsReply.parse(await res.json());
      expect(reply.sources.skiddle).toBe("ok");
      expect(reply.listings).toHaveLength(6);
      expect(reply.listings.every((l) => l.forecast === undefined)).toBe(true);
    }
    expect(warn).toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  });

  it("does not keep a reply whose forecast failed, so the next call asks again", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    let fail = true;
    const { fetch, calls } = skiddleAndWeather(() =>
      fail ? new Response("busy", { status: 503 }) : Response.json(forecast),
    );
    const route = listingsRoute({ key: "test-key", affiliateTag: "", fetch, cache: await freshCache(), now });
    await route.request(leeds);
    fail = false;
    const reply = ListingsReply.parse(await (await route.request(leeds)).json());
    expect(reply.listings.find((l) => l.id === "skiddle-42264908")?.forecast).toBeDefined();
    expect(calls.filter((c) => c.url.hostname === "api.open-meteo.com")).toHaveLength(2);
  });
});

describe("GET /listings with Viator", () => {
  it("holds both Skiddle events and Viator experiences", async () => {
    const { fetch, viatorCalls } = providersFetch();
    const route = listingsRoute({ key: "test-key", affiliateTag: "", viator, fetch, cache: await freshCache(), now });
    const res = await route.request(leedsWide);
    expect(res.status).toBe(200);
    const reply = ListingsReply.parse(await res.json());
    expect(reply.sources).toEqual({ skiddle: "ok", viator: "ok" });
    expect(reply.listings.filter((l) => l.source === "skiddle")).toHaveLength(6);
    const tours = reply.listings.filter((l) => l.source === "viator");
    expect(tours.map((l) => l.id)).toEqual(["viator-450425P4"]);
    expect(tours[0]).toMatchObject({ venue: "RHS Garden Harlow Carr", area: "Harrogate", priceGBP: 13.6 });

    const [search, ...rest] = viatorCalls();
    expect(search?.method).toBe("POST");
    expect(search?.url.toString()).toBe("https://viator.test/partner/products/search");
    expect(search?.body).toMatchObject({ filtering: { destination: "26342" }, currency: "GBP" });
    expect(search?.headers.get("exp-api-key")).toBe("viator-test-key");
    expect(search?.headers.get("accept")).toBe("application/json;version=2.0");
    const locations = rest.find((c) => c.url.pathname.endsWith("/locations/bulk"));
    expect(locations?.method).toBe("POST");
    expect(locations?.body).toEqual({
      locations: expect.arrayContaining(["LOC-6eKJ+or5y8o99Qw0C8xWyGt3IV2r5ciu1/VPnJKThTE="]),
    });
  });

  it("asks for the schedules of only the Viator experiences it lists", async () => {
    const { fetch, viatorCalls } = providersFetch();
    const route = listingsRoute({ key: "test-key", affiliateTag: "", viator, fetch, cache: await freshCache(), now });
    const reply = ListingsReply.parse(await (await route.request(leedsWide)).json());
    const asked = viatorCalls().filter((c) => c.url.pathname.includes("/availability/schedules/"));
    expect(asked.map((c) => `${c.method} ${c.url}`)).toEqual([
      "GET https://viator.test/partner/availability/schedules/450425P4",
    ]);
    expect(asked[0]?.headers.get("exp-api-key")).toBe("viator-test-key");
    // Harlow Carr is open all day rather than starting at set times, so it has no date.
    const [garden] = reply.listings.filter((l) => l.source === "viator");
    expect(garden).toMatchObject({ id: "viator-450425P4", dateConfirmed: false, start: null, end: null });
  });

  it("gives a Viator tour that runs every Saturday next Saturday's start and its end", async () => {
    // Harlow Carr's product given the recorded schedule of a tour that runs every Saturday at 11:00.
    const saturdays = { ...viatorSchedules.find((s) => s.productCode === "172733P1"), productCode: "450425P4" };
    const { fetch } = providersFetch({
      viator: (url) =>
        url.pathname.endsWith("/availability/schedules/450425P4") ? Response.json(saturdays) : undefined,
    });
    const route = listingsRoute({ key: "test-key", affiliateTag: "", viator, fetch, cache: await freshCache(), now });
    const reply = ListingsReply.parse(await (await route.request(leedsWide)).json());
    const [tour] = reply.listings.filter((l) => l.source === "viator");
    expect(tour).toMatchObject({
      id: "viator-450425P4",
      dateConfirmed: true,
      start: "2026-12-26T11:00:00+00:00",
      // The recorded search gives this product a length of 2 to 6 hours, so its end is left open.
      end: null,
      recurring: { every: "week", day: "sat", time: "11:00" },
    });
  });

  it("keeps a Viator experience without a date when its schedule does not come back", async () => {
    const { fetch } = providersFetch({
      viator: (url) =>
        url.pathname.includes("/availability/schedules/") ? new Response("busy", { status: 500 }) : undefined,
    });
    const route = listingsRoute({ key: "test-key", affiliateTag: "", viator, fetch, cache: await freshCache(), now });
    const reply = ListingsReply.parse(await (await route.request(leedsWide)).json());
    expect(reply.sources.viator).toBe("ok");
    const [garden] = reply.listings.filter((l) => l.source === "viator");
    expect(garden).toMatchObject({ id: "viator-450425P4", dateConfirmed: false, start: null });
  });

  // The recorded Leeds walking tour meets at a Google place, which Viator sends without coordinates.
  function walkingTourWith(itinerary: unknown) {
    const tour = viatorDetails.find((d) => d.productCode === "172733P1");
    return providersFetch({
      viator: (url) =>
        url.pathname.endsWith("/products/172733P1") ? Response.json({ ...tour, itinerary }) : undefined,
    });
  }

  it("lists a tour whose meeting point has no coordinates at a stop near the town", async () => {
    // The one recorded Leeds place with coordinates stands in for the tour's stop.
    const ref = "LOC-6eKJ+or5y8o99Qw0C8xWyGt3IV2r5ciu1/VPnJKThTE=";
    const { fetch, viatorCalls } = walkingTourWith({
      itineraryItems: [{ pointOfInterestLocation: { location: { ref } } }],
    });
    const route = listingsRoute({ key: "test-key", affiliateTag: "", viator, fetch, cache: await freshCache(), now });
    const reply = ListingsReply.parse(await (await route.request(leedsWide)).json());
    expect(reply.listings.find((l) => l.id === "viator-172733P1")).toMatchObject({
      meetingPoint: "Visits RHS Garden Harlow Carr",
      approxPlace: true,
      dateConfirmed: true,
    });
    expect(viatorCalls().filter((c) => c.url.pathname.endsWith("/locations/bulk"))).toHaveLength(1);
  });

  // The same tour, with a postcode in its meeting point's words and a stop it could also be placed at.
  function tourWithPostcode(postcodes: () => Response) {
    const tour = viatorDetails.find((d) => d.productCode === "172733P1");
    const [start] = tour?.logistics.start ?? [];
    const logistics = { start: [{ ...start, description: "Meet at 1 City Square, Leeds LS12ES." }] };
    const itinerary = { pointsOfInterest: [{ ref: "LOC-6eKJ+or5y8o99Qw0C8xWyGt3IV2r5ciu1/VPnJKThTE=" }] };
    return providersFetch({
      viator: (url) =>
        url.pathname.endsWith("/products/172733P1") ? Response.json({ ...tour, logistics, itinerary }) : undefined,
      postcodes,
    });
  }

  it("places a tour at the postcode in its meeting point's words, before any stop", async () => {
    const found = { postcode: "LS1 2ES", latitude: 53.7965, longitude: -1.5478, admin_district: "Leeds" };
    const { fetch, calls } = tourWithPostcode(() =>
      Response.json({ status: 200, result: [{ query: "LS1 2ES", result: found }] }),
    );
    const route = listingsRoute({ key: "test-key", affiliateTag: "", viator, fetch, cache: await freshCache(), now });
    const reply = ListingsReply.parse(await (await route.request(leedsWide)).json());
    expect(reply.listings.find((l) => l.id === "viator-172733P1")).toMatchObject({
      lat: 53.7965,
      lng: -1.5478,
      meetingPoint: "Near LS1 2ES",
      area: "Leeds",
      approxPlace: true,
    });
    const asked = calls.filter((c) => c.url.hostname === "api.postcodes.io");
    expect(asked.map((c) => c.body)).toEqual([{ postcodes: ["LS1 2ES"] }]);
    expect(asked[0]?.headers.get("exp-api-key")).toBeNull();
  });

  it.each([
    ["fails", () => new Response("busy", { status: 500 })],
    ["does not know the postcode", () => Response.json({ status: 200, result: [{ query: "LS1 2ES", result: null }] })],
  ])("falls back to a stop when the postcode service %s", async (_, postcodes) => {
    const { fetch } = tourWithPostcode(postcodes);
    const route = listingsRoute({ key: "test-key", affiliateTag: "", viator, fetch, cache: await freshCache(), now });
    const reply = ListingsReply.parse(await (await route.request(leedsWide)).json());
    expect(reply.sources.viator).toBe("ok");
    expect(reply.listings.find((l) => l.id === "viator-172733P1")?.meetingPoint).toBe("Visits RHS Garden Harlow Carr");
  });

  it("asks the postcode service nothing when no meeting point has a postcode", async () => {
    const { fetch, calls } = providersFetch();
    const route = listingsRoute({ key: "test-key", affiliateTag: "", viator, fetch, cache: await freshCache(), now });
    await route.request(leedsWide);
    expect(calls.some((c) => c.url.hostname === "api.postcodes.io")).toBe(false);
  });

  it("still lists the others when a tour's itinerary has a shape we do not know", async () => {
    const { fetch } = walkingTourWith({ itineraryItems: "changed" });
    const route = listingsRoute({ key: "test-key", affiliateTag: "", viator, fetch, cache: await freshCache(), now });
    const reply = ListingsReply.parse(await (await route.request(leedsWide)).json());
    expect(reply.sources.viator).toBe("ok");
    expect(reply.listings.filter((l) => l.source === "viator").map((l) => l.id)).toEqual(["viator-450425P4"]);
  });

  it("asks for at most 10 Viator schedules in one request", async () => {
    // Twelve copies of the Harlow Carr product, so twelve experiences are near enough to list.
    const [garden] = viatorSearch.products.filter((p) => p.productCode === "450425P4");
    const many = Array.from({ length: 12 }, (_, i) => ({ ...garden, productCode: `GARDEN${i}` }));
    const gardenDetails = viatorDetails.find((d) => d.productCode === "450425P4");
    const saturdays = viatorSchedules.find((s) => s.productCode === "172733P1");
    const { fetch, viatorCalls } = providersFetch({
      viator: (url) => {
        const code = url.pathname.split("/").pop() ?? "";
        if (url.pathname.endsWith("/products/search")) return Response.json({ ...viatorSearch, products: many });
        if (url.pathname.includes("/availability/schedules/"))
          return Response.json({ ...saturdays, productCode: code });
        if (code.startsWith("GARDEN")) return Response.json({ ...gardenDetails, productCode: code });
        return undefined;
      },
    });
    const route = listingsRoute({ key: "test-key", affiliateTag: "", viator, fetch, cache: await freshCache(), now });
    const reply = ListingsReply.parse(await (await route.request(leedsWide)).json());
    const tours = reply.listings.filter((l) => l.source === "viator");
    expect(tours).toHaveLength(12);
    expect(viatorCalls().filter((c) => c.url.pathname.includes("/availability/schedules/"))).toHaveLength(10);
    expect(tours.filter((l) => l.dateConfirmed)).toHaveLength(10);
  });

  it("keeps only Viator experiences within km of the point", async () => {
    const { fetch } = providersFetch();
    const route = listingsRoute({ key: "test-key", affiliateTag: "", viator, fetch, cache: await freshCache(), now });
    const reply = ListingsReply.parse(await (await route.request(leeds)).json());
    expect(reply.sources.viator).toBe("ok");
    expect(reply.listings.filter((l) => l.source === "viator")).toEqual([]);
  });

  it("still gives Skiddle events and says Viator failed when Viator answers badly", async () => {
    const { fetch, calls } = providersFetch({ viator: () => new Response("busy", { status: 500 }) });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const error = vi.spyOn(console, "error");
    const route = listingsRoute({ key: "test-key", affiliateTag: "", viator, fetch, cache: await freshCache(), now });
    const res = await route.request(leedsWide);
    expect(res.status).toBe(200);
    const reply = ListingsReply.parse(await res.json());
    expect(reply.sources).toEqual({ skiddle: "ok", viator: "failed" });
    expect(reply.listings).toHaveLength(6);
    expect(reply.listings.every((l) => l.source === "skiddle")).toBe(true);
    expect(warn).toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();

    // A reply with a failed source is not kept, so the next call asks again.
    const before = calls.length;
    await route.request(leedsWide);
    expect(calls.length).toBeGreaterThan(before);
  });

  // Viator answers as usual, except that calls whose path matches never answer until they are given up on.
  function stuckViator(stuck: (path: string) => boolean) {
    const inner = providersFetch();
    const fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      if (url.hostname !== "viator.test" || !stuck(url.pathname)) return inner.fetch(input, init);
      return new Promise((_, reject) => {
        init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
      });
    }) as typeof globalThis.fetch;
    return fetch;
  }

  it.each([
    ["search", (path: string) => path.endsWith("/products/search")],
    ["details", (path: string) => /\/products\/(?!search$)/.test(path)],
    ["places", (path: string) => path.endsWith("/locations/bulk")],
  ])("gives Skiddle events and says Viator failed when its %s call takes too long", async (_, stuck) => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const slow = { ...viator, limitMs: 50 };
    const route = listingsRoute({
      key: "test-key",
      affiliateTag: "",
      viator: slow,
      fetch: stuckViator(stuck),
      cache: await freshCache(),
      now,
    });
    const reply = ListingsReply.parse(await (await route.request(leedsWide)).json());
    expect(reply.sources).toEqual({ skiddle: "ok", viator: "failed" });
    expect(reply.listings).toHaveLength(6);
  });

  it("keeps Viator experiences without a date when only their schedules take too long", async () => {
    const fetch = stuckViator((path) => path.includes("/availability/schedules/"));
    const slow = { ...viator, limitMs: 200 };
    const route = listingsRoute({
      key: "test-key",
      affiliateTag: "",
      viator: slow,
      fetch,
      cache: await freshCache(),
      now,
    });
    const reply = ListingsReply.parse(await (await route.request(leedsWide)).json());
    expect(reply.sources.viator).toBe("ok");
    const [garden] = reply.listings.filter((l) => l.source === "viator");
    expect(garden).toMatchObject({ id: "viator-450425P4", dateConfirmed: false, start: null });
  });

  it("still gives Viator experiences when Skiddle fails", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { fetch } = providersFetch({ skiddle: () => new Response("busy", { status: 503 }) });
    const route = listingsRoute({ key: "test-key", affiliateTag: "", viator, fetch, cache: await freshCache(), now });
    const reply = ListingsReply.parse(await (await route.request(leedsWide)).json());
    expect(reply.sources).toEqual({ skiddle: "failed", viator: "ok" });
    expect(reply.listings.map((l) => l.id)).toEqual(["viator-450425P4"]);
  });

  it("asks Skiddle and Viator side by side, not one after the other", async () => {
    let skiddleAnswered = false;
    let viatorAskedFirst = false;
    let release: () => void = () => {};
    const skiddleWaits = new Promise<void>((resolve) => {
      release = resolve;
      // If Viator is only asked after Skiddle, let Skiddle go after a moment so the test fails instead of hanging.
      setTimeout(resolve, 300);
    });
    const inner = providersFetch();
    const fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("skiddle")) {
        await skiddleWaits;
        skiddleAnswered = true;
      } else if (!skiddleAnswered) {
        viatorAskedFirst = true;
        release();
      }
      return inner.fetch(input, init);
    }) as typeof globalThis.fetch;
    const route = listingsRoute({ key: "test-key", affiliateTag: "", viator, fetch, cache: await freshCache(), now });
    const reply = ListingsReply.parse(await (await route.request(leedsWide)).json());
    expect(viatorAskedFirst).toBe(true);
    expect(reply.sources).toEqual({ skiddle: "ok", viator: "ok" });
  });

  it("says Viator is off and never calls it without a Viator key", async () => {
    const { fetch, viatorCalls } = providersFetch();
    const route = listingsRoute({
      key: "test-key",
      affiliateTag: "",
      viator: { ...viator, key: undefined },
      fetch,
      cache: await freshCache(),
      now,
    });
    const reply = ListingsReply.parse(await (await route.request(leedsWide)).json());
    expect(reply.sources).toEqual({ skiddle: "ok", viator: "off" });
    expect(viatorCalls()).toHaveLength(0);
  });

  it("never sends the Viator key back to the phone", async () => {
    const { fetch } = providersFetch();
    const route = listingsRoute({ key: "test-key", affiliateTag: "", viator, fetch, cache: await freshCache(), now });
    const text = await (await route.request(leedsWide)).text();
    expect(text).not.toContain("viator-test-key");
  });

  it("says Viator is ok with no experiences when the nearest town has no Viator destination", async () => {
    const { fetch, viatorCalls } = providersFetch();
    const route = listingsRoute({ key: "test-key", affiliateTag: "", viator, fetch, cache: await freshCache(), now });
    const reply = ListingsReply.parse(await (await route.request("/listings?lat=53.7676&lng=-0.3274&km=10")).json());
    expect(reply.sources.viator).toBe("ok");
    expect(viatorCalls()).toHaveLength(0);
  });
});

describe("GET /listings weather with Viator", () => {
  it("asks Open-Meteo only for the outdoor Skiddle event, since Viator experiences have no confirmed date", async () => {
    const { fetch, calls } = providersFetch({
      skiddle: () => Response.json(withFestivalTomorrow),
      weather: () => Response.json(forecast),
    });
    const route = listingsRoute({ key: "test-key", affiliateTag: "", viator, fetch, cache: await freshCache(), now });
    const reply = ListingsReply.parse(await (await route.request(leedsWide)).json());
    expect(reply.sources).toEqual({ skiddle: "ok", viator: "ok" });
    expect(reply.listings.find((l) => l.id === "skiddle-42264908")?.forecast).toEqual({
      tempC: 6.9,
      summary: "Mostly clear",
    });
    expect(reply.listings.find((l) => l.id === "viator-450425P4")?.forecast).toBeUndefined();
    expect(calls.filter((c) => c.url.hostname === "api.open-meteo.com")).toHaveLength(1);
  });
});

describe("createApp", () => {
  it("serves /listings with the fetch it is given and the key from the environment", async () => {
    const { fetch, calls } = standInFetch();
    const app = createApp({ ...env, SKIDDLE_API_KEY: "test-key" }, { fetch });
    const res = await app.request("/listings?lat=53.1&lng=-1.1&km=5");
    expect(res.status).toBe(200);
    const reply = ListingsReply.parse(await res.json());
    expect(reply.sources.skiddle).toBe("ok");
    expect(calls).toHaveLength(1);
  });

  it("passes the Viator key and address from the environment", async () => {
    const { fetch, viatorCalls } = providersFetch();
    const app = createApp(
      { ...env, SKIDDLE_API_KEY: "test-key", VIATOR_API_KEY: "viator-test-key", VIATOR_BASE_URL: viator.baseUrl },
      { fetch },
    );
    const reply = ListingsReply.parse(await (await app.request("/listings?lat=53.80&lng=-1.55&km=25")).json());
    expect(reply.sources).toEqual({ skiddle: "ok", viator: "ok" });
    expect(viatorCalls()[0]?.headers.get("exp-api-key")).toBe("viator-test-key");
  });
});
