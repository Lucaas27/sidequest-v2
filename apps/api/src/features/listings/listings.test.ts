import type { ListingsQuery } from "@app/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import { listingsRoute } from "./listings.route.ts";
import { type ListingsOptions, listingsNear } from "./listings.ts";
import recorded from "./skiddle.fixture.json";

const leeds: ListingsQuery = { lat: 53.7997, lng: -1.5492, km: 10 };
const asked = new Date("2026-12-21T18:00:00Z");
const tenMinutesLater = new Date("2026-12-21T18:10:00Z");

// Skiddle on, answered with its recorded reply or with reply() when given. Each test gets its own real Workers cache.
async function setUp(name: string, reply: () => Response = () => Response.json(recorded)) {
  let calls = 0;
  const fetch = (async () => {
    calls += 1;
    return reply();
  }) as typeof globalThis.fetch;
  const cache = await caches.open(`listings-near-${name}`);
  const options: ListingsOptions = { key: "test-key", affiliateTag: "", fetch, cache, now: () => asked };
  return { options, calls: () => calls };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("listingsNear", () => {
  it("gives fresh listings without a request from a phone", async () => {
    const { options, calls } = await setUp("fresh");
    const reply = await listingsNear(leeds, options);
    expect(reply.listings).toHaveLength(6);
    expect(reply.sources).toEqual({ skiddle: "ok", viator: "off" });
    expect(reply.fetchedAt).toBe("2026-12-21T18:00:00+00:00");
    expect(calls()).toBe(1);
  });

  it("gives the kept answer the second time, without asking the provider again", async () => {
    const { options, calls } = await setUp("kept");
    const first = await listingsNear(leeds, options);
    const again = await listingsNear(leeds, { ...options, now: () => tenMinutesLater });
    expect(again).toEqual(first);
    expect(calls()).toBe(1);
  });

  it("says a source failed, with a warning, and does not keep that answer", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    let fail = true;
    const { options, calls } = await setUp("failed", () =>
      fail ? new Response("busy", { status: 503 }) : Response.json(recorded),
    );
    const failed = await listingsNear(leeds, options);
    expect(failed).toMatchObject({ listings: [], sources: { skiddle: "failed" } });
    expect(warn).toHaveBeenCalledOnce();

    fail = false;
    const next = await listingsNear(leeds, options);
    expect(next.sources.skiddle).toBe("ok");
    expect(next.listings).toHaveLength(6);
    expect(calls()).toBe(2);
  });

  it("shares its kept answer with GET /listings, which says how old it is", async () => {
    const { options, calls } = await setUp("shared");
    const kept = await listingsNear(leeds, options);
    const route = listingsRoute({ ...options, now: () => tenMinutesLater });
    const res = await route.request("/listings?lat=53.7997&lng=-1.5492&km=10");
    expect(await res.json()).toEqual(kept);
    expect(calls()).toBe(1);
    expect(res.headers.get("cache-control")).toBe("public, max-age=1800");
    expect(res.headers.get("age")).toBe("600");
  });
});
