import { distanceKm, matchesDay, pickPageUrl, sampleListings, sampleNow, sortListings, ukTowns } from "@app/shared";
import { fakeListings } from "@app/shared/dev";
import { expect, test } from "vitest";
import { siteCard } from "../../site/site.logic";
import {
  eventsJsonLd,
  keepTownPage,
  pickFromPath,
  robotsTxt,
  scriptJson,
  sitemapXml,
  slugFromPath,
  townCountCacheKey,
  townCountsCacheKey,
  townFromSlug,
  townPageCacheKey,
  townPageListings,
  townPageState,
  townPageText,
  weekendListings,
} from "./town-page.logic";

const towns = ukTowns();
const leeds = towns.find((town) => town.slug === "leeds");
if (!leeds) throw new Error("Leeds is missing from ukTowns");

test("finds a town by its slug, and nothing for an unknown or oddly written one", () => {
  expect(townFromSlug("leeds", towns)).toEqual(leeds);
  expect(townFromSlug("stoke-on-trent", towns)?.name).toBe("Stoke-on-Trent");
  for (const slug of ["nowhere", "Leeds", "", "leeds/"]) expect(townFromSlug(slug, towns)).toBeNull();
});

test("shows this weekend's sample listings in Leeds, soonest first, as website cards", () => {
  const cards = townPageListings(sampleListings(), leeds, sampleNow);
  const expected = sortListings(
    sampleListings().filter((listing) => matchesDay(listing, "weekend", sampleNow) && distanceKm(leeds, listing) <= 25),
    leeds,
  ).map((listing) => siteCard(listing, leeds, sampleNow));
  // The same 18 the front page counts for Leeds this weekend.
  expect(cards).toHaveLength(18);
  expect(cards).toEqual(expected);
  expect(cards[0]).toMatchObject({
    title: expect.any(String),
    price: expect.any(String),
    distance: expect.any(String),
  });
});

test("leaves out listings in other towns and ones not on this weekend", () => {
  const ids = townPageListings(sampleListings(), leeds, sampleNow).map((card) => card.id);
  const tonight = sampleListings().find(
    (l) => !matchesDay(l, "weekend", sampleNow) && matchesDay(l, "today", sampleNow),
  );
  expect(tonight).toBeDefined();
  expect(ids).not.toContain(tonight?.id);
  const london = towns.find((town) => town.slug === "london");
  if (!london) throw new Error("London is missing");
  expect(townPageListings(sampleListings(), london, sampleNow).every((card) => !ids.includes(card.id))).toBe(true);
});

test("shows at most 40 cards", () => {
  const many = fakeListings(300);
  expect(many.filter((listing) => matchesDay(listing, "weekend", sampleNow)).length).toBeGreaterThan(40);
  expect(townPageListings(many, leeds, sampleNow)).toHaveLength(40);
});

test("shows no cards when nothing is on", () => {
  expect(townPageListings([], leeds, sampleNow)).toEqual([]);
});

test("writes the title, the weekend dates in words and a description", () => {
  expect(townPageText(leeds, sampleNow)).toEqual({
    title: "What's on in Leeds this weekend",
    dates: "Saturday 19 and Sunday 20 December",
    description:
      "Gigs, tours, markets and days out in Leeds on Saturday 19 and Sunday 20 December, soonest first. Get the app to see what is on every day.",
  });
});

test("writes the weekend dates on a Saturday, a Sunday, across two months and late at night in summer", () => {
  const dates = (now: string) => townPageText(leeds, now).dates;
  expect(dates("2026-12-19T10:00:00+00:00")).toBe("Saturday 19 and Sunday 20 December");
  expect(dates("2026-12-20T10:00:00+00:00")).toBe("Sunday 20 December");
  expect(dates("2026-01-30T12:00:00+00:00")).toBe("Saturday 31 January and Sunday 1 February");
  expect(dates("2027-05-30T10:00:00+01:00")).toBe("Sunday 30 May");
  // 23:30 on Friday in UTC is already 00:30 on Saturday in the UK in June.
  expect(dates("2026-06-26T23:30:00Z")).toBe("Saturday 27 and Sunday 28 June");
});

test("finds the slug in a town page address and nothing in any other address", () => {
  expect(slugFromPath("/whats-on/leeds")).toBe("leeds");
  expect(slugFromPath("/whats-on/stoke-on-trent/")).toBe("stoke-on-trent");
  for (const path of ["/", "/whats-on", "/whats-on/", "/whats-on/leeds/x", "/dev", "/x/whats-on/leeds"]) {
    expect(slugFromPath(path)).toBeNull();
  }
});

test("reads the town and the listing id from a pick's address", () => {
  expect(pickFromPath("/whats-on/leeds/skiddle-42264908")).toEqual({ townSlug: "leeds", id: "skiddle-42264908" });
  expect(pickFromPath("/whats-on/stoke-on-trent/viator-1/")).toEqual({ townSlug: "stoke-on-trent", id: "viator-1" });
  const odd = "viator-a/b?c#d% é";
  expect(pickFromPath(new URL(pickPageUrl("https://site.test", "leeds", odd)).pathname)).toEqual({
    townSlug: "leeds",
    id: odd,
  });
});

test("finds no pick in any other address, or in one with bad percent-encoding", () => {
  for (const path of ["/", "/whats-on/leeds", "/whats-on/leeds/", "/whats-on/leeds/a/b", "/x/whats-on/leeds/a"]) {
    expect(pickFromPath(path), path).toBeNull();
  }
  for (const path of ["/whats-on/leeds/%", "/whats-on/leeds/a%zz", "/whats-on/leeds/%E0%A4%A"]) {
    expect(pickFromPath(path), path).toBeNull();
  }
});

test("keeps a page with other store links apart", () => {
  const appStore = "https://apps.apple.com/gb/app/sample/id1?uo=4";
  const now = new Date("2026-12-18T12:00:00Z");
  const soon = townPageCacheKey("leeds", now, { appStore: null, googlePlay: null });
  const listed = townPageCacheKey("leeds", now, { appStore, googlePlay: null });
  expect(listed).not.toBe(soon);
  expect(new URL(listed).searchParams.get("appStore")).toBe(appStore);
});

test("keeps one page per town per UK calendar day", () => {
  const none = { appStore: null, googlePlay: null };
  expect(townPageCacheKey("leeds", new Date("2026-12-18T23:59:00Z"), none)).toBe(
    "https://town-pages/v3/leeds/2026-12-18",
  );
  expect(townPageCacheKey("leeds", new Date("2026-07-01T23:05:00Z"), none)).toBe(
    "https://town-pages/v3/leeds/2026-07-02",
  );
  expect(townCountCacheKey("leeds", new Date("2026-07-01T23:05:00Z"))).toBe(
    "https://town-pages/v1/count/leeds/2026-07-02",
  );
  expect(townCountsCacheKey(new Date("2026-12-18T23:59:00Z"))).toBe("https://town-pages/v1/counts/2026-12-18");
});

test("keeps a page only when no source failed, and shows an error only when nothing could be shown", () => {
  expect(keepTownPage({ skiddle: "ok", viator: "off" })).toBe(true);
  expect(keepTownPage({ skiddle: "ok", viator: "failed" })).toBe(false);
  expect(townPageState(null, 0)).toBe("error");
  expect(townPageState({ skiddle: "ok", viator: "ok" }, 3)).toBe("full");
  expect(townPageState({ skiddle: "failed", viator: "ok" }, 3)).toBe("full");
  expect(townPageState({ skiddle: "ok", viator: "off" }, 0)).toBe("empty");
  expect(townPageState({ skiddle: "failed", viator: "ok" }, 0)).toBe("error");
});

test("gives the weekend's listings in the same order as the cards", () => {
  const listings = weekendListings(sampleListings(), leeds, sampleNow);
  expect(listings.map((listing) => listing.id)).toEqual(
    townPageListings(sampleListings(), leeds, sampleNow).map((card) => card.id),
  );
});

test("describes listings with a confirmed start as schema.org events in a list", () => {
  const pageUrl = "https://site.test/whats-on/leeds";
  const listings = weekendListings(sampleListings(), leeds, sampleNow);
  const first = listings[0];
  if (!first?.start) throw new Error("expected a dated listing first");
  const undated = { ...first, id: "undated", start: null, end: null, dateConfirmed: false, recurring: null };
  const noEnd = { ...first, id: "no-end", end: null };

  const data = eventsJsonLd([first, undated, noEnd], leeds, pageUrl);
  expect(data).toEqual({
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "What's on in Leeds this weekend",
    url: pageUrl,
    numberOfItems: 2,
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        item: {
          "@type": "Event",
          name: first.title,
          description: first.description,
          startDate: first.start,
          ...(first.end ? { endDate: first.end } : {}),
          eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
          location: {
            "@type": "Place",
            name: first.venue,
            address: { "@type": "PostalAddress", addressLocality: "Leeds", addressCountry: "GB" },
          },
          image: [first.photo],
          offers: { "@type": "Offer", price: first.priceGBP, priceCurrency: "GBP", url: first.bookUrl },
        },
      },
      expect.objectContaining({ position: 2, item: expect.not.objectContaining({ endDate: expect.anything() }) }),
    ],
  });
});

test("lists no events when no listing has a confirmed start", () => {
  expect(eventsJsonLd([], leeds, "https://site.test/whats-on/leeds")).toMatchObject({
    numberOfItems: 0,
    itemListElement: [],
  });
});

test("writes JSON for a script tag that no text can close early", () => {
  const text = scriptJson({ name: "</script><script>alert(1)</script> & <!-- " });
  expect(text).not.toContain("<");
  expect(JSON.parse(text)).toEqual({ name: "</script><script>alert(1)</script> & <!-- " });
});
test("the sitemap lists the front page and every town page, each dated today in the UK", () => {
  const xml = sitemapXml("https://site.test", towns, new Date("2026-12-31T23:30:00Z"));
  expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n')).toBe(true);
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  expect(doc.querySelector("parsererror")).toBeNull();
  expect(doc.documentElement.getAttribute("xmlns")).toBe("http://www.sitemaps.org/schemas/sitemap/0.9");
  const urls = [...doc.getElementsByTagName("url")];
  expect(urls.map((url) => url.getElementsByTagName("loc")[0]?.textContent)).toEqual([
    "https://site.test/",
    ...towns.map((town) => `https://site.test/whats-on/${town.slug}`),
  ]);
  expect(urls).toHaveLength(36);
  for (const url of urls) expect(url.getElementsByTagName("lastmod")[0]?.textContent).toBe("2026-12-31");
});

test("the sitemap date follows the UK clock in summer", () => {
  // 23:30 UTC on 1 July is 00:30 on 2 July in London.
  const xml = sitemapXml("https://site.test", towns.slice(0, 1), new Date("2026-07-01T23:30:00Z"));
  expect(xml).toContain("<lastmod>2026-07-02</lastmod>");
});

test("robots.txt lets every crawler in, keeps /dev out and names the sitemap", () => {
  expect(robotsTxt("https://site.test")).toBe(
    "User-agent: *\nAllow: /\nDisallow: /dev\n\nSitemap: https://site.test/sitemap.xml\n",
  );
});

test("a tour placed at one of its stops is not listed for search engines as happening at that stop", () => {
  const [first] = sampleListings().filter((listing) => listing.start !== null);
  if (!first) throw new Error("no dated sample listing");
  const data = eventsJsonLd([{ ...first, approxPlace: true }], leeds, "https://example.com/leeds");
  expect(data.itemListElement[0]?.item.location.name).toBe("Leeds");
});
