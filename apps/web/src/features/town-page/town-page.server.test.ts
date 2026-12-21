import { type ListingsReply, sampleListings, sampleNow, ukTowns } from "@app/shared";
import { expect, test } from "vitest";
import { townPageListings } from "./town-page.logic";
import { handleTownPage, type PageCache, type ServiceBinding } from "./town-page.server";

const leeds = ukTowns().find((town) => town.slug === "leeds");
if (!leeds) throw new Error("Leeds is missing from ukTowns");

const okReply: ListingsReply = {
  listings: sampleListings(),
  fetchedAt: sampleNow,
  sources: { skiddle: "ok", viator: "ok" },
};

// A stand-in for the API Worker's service binding: answers every /listings ask with `reply` and remembers the asks.
function standInApi(answer: () => Promise<Response> | Response = () => Response.json(okReply)) {
  const asks: string[] = [];
  const api: ServiceBinding = {
    fetch: async (input) => {
      asks.push(typeof input === "string" ? input : input.url);
      return answer();
    },
  };
  return { api, asks };
}

// caches.default stand-in: keeps whole responses in memory, by key.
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

const page = (path: string) => new Request(`https://site.test${path}`);
const read = async (response: Response) => new DOMParser().parseFromString(await response.text(), "text/html");

test("serves the Leeds page with this weekend's listings as a whole HTML document", async () => {
  const { api, asks } = standInApi();
  const { cache } = memoryCache();
  const response = await handleTownPage(page("/whats-on/leeds"), { api, cache, now: new Date(sampleNow) });

  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toBe("text/html; charset=utf-8");
  expect(response.headers.get("cache-control")).toBe("public, max-age=3600");
  const html = await response.clone().text();
  expect(html.startsWith("<!DOCTYPE html>")).toBe(true);
  expect(html).toContain('<html lang="en-GB">');

  const doc = await read(response);
  expect(doc.title).toBe("What's on in Leeds this weekend");
  expect(doc.querySelector('meta[name="description"]')?.getAttribute("content")).toContain(
    "Gigs, tours, markets and days out in Leeds on Saturday 19 and Sunday 20 December",
  );
  expect(doc.querySelector('meta[name="viewport"]')?.getAttribute("content")).toBe(
    "width=device-width, initial-scale=1",
  );
  expect(doc.querySelector("h1")?.textContent).toBe("What's on in Leeds this weekend");
  const cards = townPageListings(sampleListings(), leeds, sampleNow);
  expect(doc.querySelectorAll("article")).toHaveLength(cards.length);
  expect(doc.querySelector("article")?.textContent).toContain(cards[0]?.title);

  expect(asks).toHaveLength(1);
  const asked = new URL(asks[0] ?? "");
  expect(asked.origin + asked.pathname).toBe("https://api/listings");
  expect(Object.fromEntries(asked.searchParams)).toEqual({ lat: `${leeds.lat}`, lng: `${leeds.lng}`, km: "25" });
});

test("says nothing is listed when the weekend has no listings, and keeps that page", async () => {
  const { api } = standInApi(() =>
    Response.json({ ...okReply, listings: [], sources: { skiddle: "ok", viator: "off" } }),
  );
  const { cache, kept } = memoryCache();
  const response = await handleTownPage(page("/whats-on/leeds"), { api, cache, now: new Date(sampleNow) });
  expect(response.status).toBe(200);
  expect((await read(response)).body.textContent).toContain("Nothing listed for this weekend yet.");
  expect(kept.size).toBe(1);
});

test("answers an unknown town with a short not-found page and never asks the API", async () => {
  const { api, asks } = standInApi();
  const { cache, kept } = memoryCache();
  for (const path of ["/whats-on/nowhere", "/whats-on/Leeds", "/whats-on/", "/whats-on/leeds/extra"]) {
    const response = await handleTownPage(page(path), { api, cache, now: new Date(sampleNow) });
    expect(response.status, path).toBe(404);
    const doc = await read(response);
    expect(doc.title).toBe("Town not found");
    expect(doc.querySelector("h1")?.textContent).toBe("We could not find that town");
    expect(doc.querySelector('a[href="/"]')).not.toBeNull();
  }
  expect(asks).toHaveLength(0);
  expect(kept.size).toBe(0);
});

test("shows the error state with 503 and keeps nothing when the API ask fails", async () => {
  const failures: (() => Promise<Response> | Response)[] = [
    () => Promise.reject(new Error("network down")),
    () => new Response("boom", { status: 500 }),
    () => Response.json({ listings: "nope" }),
    () => Response.json({ ...okReply, listings: [], sources: { skiddle: "ok", viator: "failed" } }),
  ];
  for (const answer of failures) {
    const { api } = standInApi(answer);
    const { cache, kept } = memoryCache();
    const response = await handleTownPage(page("/whats-on/leeds"), { api, cache, now: new Date(sampleNow) });
    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const doc = await read(response);
    expect(doc.querySelector('[role="alert"]')?.textContent).toBe(
      "We could not load this weekend's listings. Please try again soon.",
    );
    expect(doc.querySelectorAll("article")).toHaveLength(0);
    expect(kept.size).toBe(0);
  }
});

test("shows what one source found when the other failed, but builds the page again next visit", async () => {
  const { api, asks } = standInApi(() => Response.json({ ...okReply, sources: { skiddle: "ok", viator: "failed" } }));
  const { cache, kept } = memoryCache();
  const now = new Date(sampleNow);
  const response = await handleTownPage(page("/whats-on/leeds"), { api, cache, now });
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect((await read(response)).querySelectorAll("article").length).toBeGreaterThan(0);
  await handleTownPage(page("/whats-on/leeds"), { api, cache, now });
  expect(asks).toHaveLength(2);
  expect(kept.size).toBe(0);
});

test("serves a second visit on the same UK day from the cache without asking the API", async () => {
  const { api, asks } = standInApi();
  const { cache, kept } = memoryCache();
  const first = await handleTownPage(page("/whats-on/leeds"), { api, cache, now: new Date("2026-12-18T09:00:00Z") });
  const second = await handleTownPage(page("/whats-on/leeds"), { api, cache, now: new Date("2026-12-18T23:30:00Z") });
  expect(asks).toHaveLength(1);
  expect([...kept.keys()]).toEqual(["https://town-pages/v2/leeds/2026-12-18"]);
  expect(second.status).toBe(200);
  expect(await second.text()).toBe(await first.text());
});

test("builds the page again on a new UK day", async () => {
  const { api, asks } = standInApi();
  const { cache, kept } = memoryCache();
  // 23:30 UTC on 18 December is still the 18th in the UK; in summer 23:30 UTC is already the next UK day.
  await handleTownPage(page("/whats-on/leeds"), { api, cache, now: new Date("2026-12-18T23:30:00Z") });
  await handleTownPage(page("/whats-on/leeds"), { api, cache, now: new Date("2026-12-19T00:30:00Z") });
  await handleTownPage(page("/whats-on/leeds"), { api, cache, now: new Date("2026-06-19T22:30:00Z") });
  await handleTownPage(page("/whats-on/leeds"), { api, cache, now: new Date("2026-06-19T23:30:00Z") });
  expect(asks).toHaveLength(4);
  expect([...kept.keys()]).toEqual([
    "https://town-pages/v2/leeds/2026-12-18",
    "https://town-pages/v2/leeds/2026-12-19",
    "https://town-pages/v2/leeds/2026-06-19",
    "https://town-pages/v2/leeds/2026-06-20",
  ]);
});

test("keeps each town's page apart", async () => {
  const { api, asks } = standInApi();
  const { cache, kept } = memoryCache();
  const now = new Date(sampleNow);
  await handleTownPage(page("/whats-on/leeds"), { api, cache, now });
  const york = await handleTownPage(page("/whats-on/york"), { api, cache, now });
  expect(asks).toHaveLength(2);
  expect(kept.size).toBe(2);
  expect((await read(york)).title).toBe("What's on in York this weekend");
});
