import { type ListingsReply, pickPageUrl, sampleListings, sampleNow, ukTowns } from "@app/shared";
import { expect, test } from "vitest";
import { handlePickPage } from "./pick-page.server";
import type { ServiceBinding } from "./town-page.server";

const leeds = ukTowns().find((town) => town.slug === "leeds");
if (!leeds) throw new Error("Leeds is missing from ukTowns");
const ghosts = sampleListings().find((listing) => listing.id === "lds-ghosts-lantern-walk");
if (!ghosts) throw new Error("the lantern walk is missing from the sample listings");

const okReply: ListingsReply = {
  listings: sampleListings(),
  fetchedAt: sampleNow,
  sources: { skiddle: "ok", viator: "ok" },
};

// Asks for a page with a stand-in for the API Worker, which answers every ask with `answer`.
async function visit(path: string, answer: () => Response = () => Response.json(okReply)) {
  const asks: string[] = [];
  const api: ServiceBinding = {
    fetch: async (input) => {
      asks.push(typeof input === "string" ? input : input.url);
      return answer();
    },
  };
  const response = await handlePickPage(new Request(`https://site.test${path}`), { api, now: new Date(sampleNow) });
  const html = await response.text();
  const doc = new DOMParser().parseFromString(html, "text/html");
  const link = (text: string) =>
    [...doc.querySelectorAll("a")].find((a) => a.textContent?.trim() === text)?.getAttribute("href");
  return { response, html, doc, link, asks };
}

function expectNeverKept(response: Response) {
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(response.headers.get("x-robots-tag")).toBe("noindex");
}

test("shows the pick's photo, time, price and place, never kept and not for search engines", async () => {
  const { response, html, doc, asks } = await visit("/whats-on/leeds/lds-ghosts-lantern-walk");
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toBe("text/html; charset=utf-8");
  expectNeverKept(response);
  expect(html.startsWith("<!DOCTYPE html>")).toBe(true);

  expect(doc.title).toBe("Ghosts of Old Leeds lantern walk");
  expect(doc.querySelector("h1")?.textContent).toBe("Ghosts of Old Leeds lantern walk");
  expect(doc.querySelector("main img")?.getAttribute("src")).toBe(ghosts.photo);
  const text = doc.querySelector("main")?.textContent ?? "";
  for (const part of [
    "Adults only",
    "From: Viator",
    "Today, 19:30",
    "£14 per adult",
    "Meets outside Leeds Minster",
    "Leeds Minster, City centre",
    ghosts.description,
    "Booking opens Viator’s site. Sidequest may earn a small fee if you book. Your price stays the same.",
  ]) {
    expect(text).toContain(part);
  }

  const share = (property: string) => doc.querySelector(`meta[property="${property}"]`)?.getAttribute("content");
  expect(share("og:image")).toBe(ghosts.photo);
  expect(share("og:url")).toBe("https://site.test/whats-on/leeds/lds-ghosts-lantern-walk");

  expect(asks).toHaveLength(1);
  const asked = new URL(asks[0] ?? "");
  expect(asked.origin + asked.pathname).toBe("https://api/listings");
  expect(Object.fromEntries(asked.searchParams)).toEqual({ lat: `${leeds.lat}`, lng: `${leeds.lng}`, km: "25" });
});

test("has one main button, which opens this pick in the app, and a quieter link to the provider", async () => {
  const { doc, link } = await visit("/whats-on/leeds/lds-ghosts-lantern-walk");
  const main = doc.querySelectorAll(".btn.primary");
  expect(main).toHaveLength(1);
  expect(main[0]?.textContent).toBe("Open in the app");
  expect(link("Open in the app")).toBe("sidequest-v2://listing/lds-ghosts-lantern-walk?town=leeds");
  expect(link("Book on Viator")).toBe(ghosts.bookUrl);
});

test("finds a pick by its decoded id, and the button names the town in the page's address", async () => {
  const id = "viator-a/b?c";
  const listings = [{ ...ghosts, id }];
  const { response, link } = await visit(new URL(pickPageUrl("https://site.test", "bradford", id)).pathname, () =>
    Response.json({ ...okReply, listings }),
  );
  expect(response.status).toBe(200);
  expect(link("Open in the app")).toBe("sidequest-v2://listing/viator-a%2Fb%3Fc?town=bradford");
});

test("text from a provider cannot become markup", async () => {
  const listings = [{ ...ghosts, title: "<script>bad()</script>", description: "<img src=x onerror=bad()>" }];
  const { doc } = await visit("/whats-on/leeds/lds-ghosts-lantern-walk", () => Response.json({ ...okReply, listings }));
  expect(doc.querySelector("h1")?.textContent).toBe("<script>bad()</script>");
  expect(doc.querySelectorAll("script")).toHaveLength(0);
  expect(doc.querySelectorAll("main img")).toHaveLength(1);
});

test("a pick no longer listed answers 404 with a clear message and a link to the town", async () => {
  const { response, doc, link } = await visit("/whats-on/leeds/skiddle-gone");
  expect(response.status).toBe(404);
  expectNeverKept(response);
  expect(doc.querySelector("h1")?.textContent).toBe("This one has gone");
  expect(link("See what’s on in Leeds")).toBe("/whats-on/leeds");
  expect(link("Open in the app")).toBeUndefined();
});

test("answers 503, not gone, when a source failed or the listings could not be read", async () => {
  const answers = [
    () => Response.json({ ...okReply, sources: { skiddle: "failed", viator: "ok" } }),
    () => new Response("no", { status: 502 }),
    () => Response.json({ surprise: true }),
    () => {
      throw new Error("no answer");
    },
  ];
  for (const answer of answers) {
    const { response, doc, link } = await visit("/whats-on/leeds/skiddle-a%2Fb", answer);
    expect(response.status).toBe(503);
    expectNeverKept(response);
    expect(doc.querySelector("h1")?.textContent).toBe("We couldn’t load this");
    expect(link("Try again")).toBe("/whats-on/leeds/skiddle-a%2Fb");
    expect(link("See what’s on in Leeds")).toBe("/whats-on/leeds");
  }
});

test("an unknown town gets the town page's 404 and never asks the API", async () => {
  const { response, doc, asks } = await visit("/whats-on/nowhere/skiddle-1");
  expect(response.status).toBe(404);
  expect(doc.title).toBe("Town not found");
  expect(doc.querySelector("h1")?.textContent).toBe("We could not find that town");
  expect(asks).toHaveLength(0);
});
