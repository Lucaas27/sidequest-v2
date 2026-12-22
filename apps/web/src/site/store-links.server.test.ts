import { StoreLinksReply } from "@app/shared";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { PageCache } from "./page-cache";
import { findStoreLinks, storeLinksResponse } from "./store-links.server";

const appStore = "https://apps.apple.com/gb/app/sample/id123456789";
const googlePlay = "https://play.google.com/store/apps/details?id=com.example.sample";
const none = { appStore: null, googlePlay: null };
const appleAsk = "https://itunes.apple.com/lookup?bundleId=com.example.sample&country=gb";
const googleAsk = "https://play.google.com/store/apps/details?id=com.example.sample&gl=GB";

const appleListed = () => Response.json({ resultCount: 1, results: [{ trackViewUrl: appStore }] });
const appleEmpty = () => Response.json({ resultCount: 0, results: [] });
const googleListed = () => new Response("<!doctype html>");
const googleMissing = () => new Response("not found", { status: 404 });

type Answer = (init?: RequestInit) => Response | Promise<Response>;

// A stand-in for the two stores. An ask to any other address fails the test.
function standInStores(apple: Answer, google: Answer) {
  const asks: { url: string; init?: RequestInit }[] = [];
  const fetcher = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    asks.push({ url, init });
    if (url.startsWith("https://itunes.apple.com/")) return apple(init);
    if (url.startsWith("https://play.google.com/")) return google(init);
    throw new Error(`unexpected ask: ${url}`);
  }) as typeof fetch;
  return { fetcher, asks };
}

function memoryCache() {
  const kept = new Map<string, Response>();
  const cache: PageCache = {
    match: async (key) => kept.get(key)?.clone(),
    put: async (key, response) => {
      kept.set(key, response.clone());
    },
  };
  return { cache, kept };
}

const find = (fetcher: typeof fetch, cache = memoryCache().cache, setByHand: StoreLinksReply = none) =>
  findStoreLinks({ fetcher, cache, setByHand, bundleId: "com.example.sample", country: "gb" });

const keptFor = (kept: Map<string, Response>) => [...kept.values()].map((r) => r.headers.get("cache-control"));

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

test("finds no links while the app is in neither store, and keeps that for an hour", async () => {
  const { fetcher, asks } = standInStores(appleEmpty, googleMissing);
  const { cache, kept } = memoryCache();
  expect(await find(fetcher, cache)).toEqual({ links: none, whole: true });
  expect(asks.map((ask) => ask.url)).toEqual([appleAsk, googleAsk]);
  expect(keptFor(kept)).toEqual(["public, max-age=3600"]);
  expect(warn).not.toHaveBeenCalled();
});

test("finds each store's page as soon as that store lists the app", async () => {
  const both = standInStores(appleListed, googleListed);
  expect(await find(both.fetcher)).toEqual({ links: { appStore, googlePlay }, whole: true });
  const apple = standInStores(appleListed, googleMissing);
  expect(await find(apple.fetcher)).toEqual({ links: { appStore, googlePlay: null }, whole: true });
  const google = standInStores(appleEmpty, googleListed);
  expect(await find(google.fetcher)).toEqual({ links: { appStore: null, googlePlay }, whole: true });
});

test("asks the stores once and then answers from the cache", async () => {
  const { fetcher, asks } = standInStores(appleListed, googleListed);
  const { cache } = memoryCache();
  const first = await find(fetcher, cache);
  expect(await find(fetcher, cache)).toEqual(first);
  expect(asks).toHaveLength(2);
});

test("asks again when what was kept cannot be read", async () => {
  const { fetcher, asks } = standInStores(appleListed, googleListed);
  const cache: PageCache = { match: async () => new Response("nonsense"), put: async () => {} };
  expect((await find(fetcher, cache)).links).toEqual({ appStore, googlePlay });
  expect(asks).toHaveLength(2);
});

test("a failed or unclear answer from Apple keeps Google's link, warns, and is kept for five minutes", async () => {
  const answers: Answer[] = [
    () => Promise.reject(new Error("offline")),
    () => new Response("busy", { status: 503 }),
    () => new Response("<!doctype html>"),
    () => Response.json({ hello: "there" }),
    () => Response.json({ resultCount: 1, results: [{ trackViewUrl: "https://evil.example/app" }] }),
  ];
  for (const answer of answers) {
    warn.mockClear();
    const { fetcher } = standInStores(answer, googleListed);
    const { cache, kept } = memoryCache();
    expect(await find(fetcher, cache)).toEqual({ links: { appStore: null, googlePlay }, whole: false });
    expect(keptFor(kept)).toEqual(["public, max-age=300"]);
    expect(warn).toHaveBeenCalledTimes(1);
  }
});

test("only a 200 from Google counts as listed, and only a 404 as a clear no", async () => {
  const answers: Answer[] = [
    () => Promise.reject(new Error("offline")),
    () => new Response("slow down", { status: 429 }),
    () => new Response(null, { status: 302, headers: { location: "https://consent.google.com/" } }),
    () => new Response(null, { status: 204 }),
  ];
  for (const answer of answers) {
    warn.mockClear();
    const { fetcher, asks } = standInStores(appleListed, answer);
    const { cache, kept } = memoryCache();
    expect(await find(fetcher, cache)).toEqual({ links: { appStore, googlePlay: null }, whole: false });
    expect(keptFor(kept)).toEqual(["public, max-age=300"]);
    expect(warn).toHaveBeenCalledTimes(1);
    // A followed redirect could end on some other page that answers 200.
    expect(asks[1]?.init?.redirect).toBe("manual");
  }
});

test("gives up on a store that has not answered after three seconds", async () => {
  const realTimeout = AbortSignal.timeout.bind(AbortSignal);
  const timeout = vi.spyOn(AbortSignal, "timeout").mockImplementation(() => realTimeout(20));
  const never: Answer = (init) =>
    new Promise((_, reject) => init?.signal?.addEventListener("abort", () => reject(init.signal?.reason)));
  const { fetcher } = standInStores(never, never);
  expect(await find(fetcher)).toEqual({ links: none, whole: false });
  expect(timeout.mock.calls).toEqual([[3000], [3000]]);
  expect(warn).toHaveBeenCalledTimes(2);
});

test("a link set by hand wins, even over a kept answer, and its store is not asked", async () => {
  const byHand = "https://apps.apple.com/gb/app/by-hand/id1";
  const { fetcher, asks } = standInStores(appleListed, googleListed);
  const { cache } = memoryCache();
  await find(fetcher, cache);
  expect((await find(fetcher, cache, { appStore: byHand, googlePlay: null })).links).toEqual({
    appStore: byHand,
    googlePlay,
  });
  asks.length = 0;
  expect((await find(fetcher, undefined, { appStore: byHand, googlePlay: null })).links).toEqual({
    appStore: byHand,
    googlePlay,
  });
  expect(asks.map((ask) => ask.url)).toEqual([googleAsk]);
  asks.length = 0;
  expect(await find(fetcher, undefined, { appStore: byHand, googlePlay })).toEqual({
    links: { appStore: byHand, googlePlay },
    whole: true,
  });
  expect(asks).toEqual([]);
});

test("a removed hand-set link does not stay behind in the cache", async () => {
  const byHand = "https://apps.apple.com/gb/app/by-hand/id1";
  const { fetcher } = standInStores(appleEmpty, googleMissing);
  const { cache } = memoryCache();
  await find(fetcher, cache, { appStore: byHand, googlePlay: null });
  expect((await find(fetcher, cache)).links).toEqual(none);
});

test("answers the front page with the links as JSON that a browser keeps for five minutes", async () => {
  const response = storeLinksResponse({ links: { appStore, googlePlay: null }, whole: true });
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toBe("application/json; charset=utf-8");
  expect(response.headers.get("cache-control")).toBe("public, max-age=300");
  expect(StoreLinksReply.parse(await response.json())).toEqual({ appStore, googlePlay: null });
});
