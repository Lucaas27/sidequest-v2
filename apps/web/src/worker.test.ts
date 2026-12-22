import { type ListingsReply, sampleListings, sampleNow, ukTowns } from "@app/shared";
import { expect, test } from "vitest";
import type { PageCache } from "./features/town-page/town-page.server";
import { type Env, route } from "./worker";

const reply: ListingsReply = {
  listings: sampleListings(),
  fetchedAt: sampleNow,
  sources: { skiddle: "ok", viator: "ok" },
};
const noCache: PageCache = { match: async () => undefined, put: async () => {} };

function env() {
  const asked: string[] = [];
  const value: Env = {
    API: { fetch: async () => Response.json(reply) },
    ASSETS: {
      fetch: async (input) => {
        asked.push(typeof input === "string" ? input : input.url);
        return new Response("static site");
      },
    },
  };
  return { env: value, asked };
}

test("sends town page addresses to the town page", async () => {
  const { env: e, asked } = env();
  const response = await route(new Request("https://site.test/whats-on/leeds"), e, noCache, new Date(sampleNow));
  expect(response.status).toBe(200);
  expect(await response.text()).toContain("What&#x27;s on in Leeds this weekend");
  expect(asked).toEqual([]);
});

test("sends a pick's address to the pick page", async () => {
  const { env: e, asked } = env();
  const ask = (path: string) => route(new Request(`https://site.test${path}`), e, noCache, new Date(sampleNow));
  const response = await ask("/whats-on/leeds/lds-ghosts-lantern-walk");
  expect(response.status).toBe(200);
  expect(await response.text()).toContain("Ghosts of Old Leeds lantern walk");
  const broken = await ask("/whats-on/leeds/%E0%A4%A");
  expect(broken.status).toBe(404);
  expect(await broken.text()).toContain("We could not find that town");
  expect(asked).toEqual([]);
});

test("sends the front page, the developer page and files to the static site", async () => {
  const { env: e, asked } = env();
  for (const path of ["/", "/dev", "/assets/index.js", "/whats-on"]) {
    const response = await route(new Request(`https://site.test${path}`), e, noCache, new Date(sampleNow));
    expect(await response.text()).toBe("static site");
  }
  expect(asked.map((url) => new URL(url).pathname)).toEqual(["/", "/dev", "/assets/index.js", "/whats-on"]);
});

test("serves the sitemap with the front page and all 35 town pages, at the asked address", async () => {
  const { env: e, asked } = env();
  const response = await route(new Request("https://site.test/sitemap.xml"), e, noCache, new Date(sampleNow));
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toBe("application/xml; charset=utf-8");
  expect(response.headers.get("cache-control")).toBe("public, max-age=86400");
  const doc = new DOMParser().parseFromString(await response.text(), "application/xml");
  const locs = [...doc.getElementsByTagName("loc")].map((loc) => loc.textContent);
  expect(locs).toHaveLength(36);
  expect(locs[0]).toBe("https://site.test/");
  expect(locs.slice(1)).toEqual(ukTowns().map((town) => `https://site.test/whats-on/${town.slug}`));
  expect(ukTowns()).toHaveLength(35);
  expect(asked).toEqual([]);
});

test("serves robots.txt pointing at this site's sitemap and keeping /dev out", async () => {
  const { env: e, asked } = env();
  const response = await route(new Request("https://other.test/robots.txt"), e, noCache, new Date(sampleNow));
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toBe("text/plain; charset=utf-8");
  expect(response.headers.get("cache-control")).toBe("public, max-age=86400");
  const text = await response.text();
  expect(text).toContain("Disallow: /dev\n");
  expect(text).toContain("Sitemap: https://other.test/sitemap.xml\n");
  expect(asked).toEqual([]);
});

test("serves the weekend counts of the eight front page towns", async () => {
  const { env: e, asked } = env();
  const response = await route(new Request("https://site.test/town-counts.json"), e, noCache, new Date(sampleNow));
  expect(response.status).toBe(200);
  const { counts } = await response.json();
  expect(Object.keys(counts)).toEqual([
    "london",
    "manchester",
    "leeds",
    "birmingham",
    "glasgow",
    "bristol",
    "edinburgh",
    "liverpool",
  ]);
  expect(counts.leeds).toBeGreaterThan(0);
  expect(asked).toEqual([]);
});
