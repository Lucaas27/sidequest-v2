import { env } from "cloudflare:workers";
import { ListingsReply } from "@app/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../../index.ts";
import forecast from "./fixtures/open-meteo-forecast.json";
import { listingsRoute } from "./listings.route.ts";
import recorded from "./skiddle.fixture.json";

// A stand-in for the outside world: answers every call with a recorded Skiddle reply and remembers the addresses.
// Open-Meteo calls get weather(), by default a reply with no hours, so other tests see no forecasts.
const noHours = { latitude: 0, longitude: 0, hourly: { time: [], temperature_2m: [], weather_code: [] } };
function standInFetch(
  reply: () => Response = () => Response.json(recorded),
  weather: () => Response = () => Response.json(noHours),
) {
  const calls: URL[] = [];
  const fetch = (async (input: RequestInfo | URL) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push(url);
    return url.hostname === "api.open-meteo.com" ? weather() : reply();
  }) as typeof globalThis.fetch;
  return { fetch, calls };
}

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
  return standInFetch(() => Response.json(withFestivalTomorrow), weather);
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

    const asked = calls.filter((u) => u.hostname === "api.open-meteo.com");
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
    expect(calls.filter((u) => u.hostname === "api.open-meteo.com")).toHaveLength(2);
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
});
