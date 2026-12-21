import { type ListingsReply, sampleListings, sampleNow } from "@app/shared";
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

test("sends the front page, the developer page and files to the static site", async () => {
  const { env: e, asked } = env();
  for (const path of ["/", "/dev", "/assets/index.js", "/whats-on"]) {
    const response = await route(new Request(`https://site.test${path}`), e, noCache, new Date(sampleNow));
    expect(await response.text()).toBe("static site");
  }
  expect(asked.map((url) => new URL(url).pathname)).toEqual(["/", "/dev", "/assets/index.js", "/whats-on"]);
});
