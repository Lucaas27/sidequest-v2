import { sampleListings, sampleNow, type Town, ukTowns } from "@app/shared";
import { colors } from "@app/ui";
import { renderToString } from "react-dom/server";
import { expect, test } from "vitest";
import type { StoreLinks } from "../../site/site.logic";
import { townPageListings, townPageText } from "./town-page.logic";
import { TownPage } from "./town-page.screen";

const found = ukTowns().find((town) => town.slug === "leeds");
if (!found) throw new Error("Leeds is missing from ukTowns");
const leeds: Town = found;
const cards = townPageListings(sampleListings(), leeds, sampleNow);
const text = townPageText(leeds, sampleNow);
const none: StoreLinks = { appStore: null, googlePlay: null };
const emptyText = "Nothing listed for this weekend yet. The app shows what is on every day.";

// Renders the page to HTML the way a server would, then reads it back as a document.
function page(state: "full" | "empty" | "error", links = none) {
  const html = renderToString(<TownPage town={leeds} cards={cards} text={text} links={links} state={state} />);
  return new DOMParser().parseFromString(html, "text/html");
}
const texts = (doc: Document, selector: string) =>
  Array.from(doc.querySelectorAll(selector), (element) => element.textContent?.trim());

test("renders on a server with the town in the heading and the weekend dates written out", () => {
  const doc = page("full");
  expect(texts(doc, "h1")).toEqual(["What's on in Leeds this weekend"]);
  expect(doc.body.textContent).toContain("Saturday 19 and Sunday 20 December");
  expect(doc.querySelector('svg[role="img"]')?.getAttribute("aria-label")).toBe("Sidequest Loop mark");
});

test("shows this weekend's cards with when, price and distance", () => {
  const doc = page("full");
  const articles = doc.querySelectorAll("article");
  expect(articles).toHaveLength(cards.length);
  const first = cards[0];
  if (!first) throw new Error("no sample cards");
  expect(articles[0]?.textContent).toContain(first.title);
  expect(articles[0]?.textContent).toContain(first.price);
  expect(articles[0]?.textContent).toContain(first.distance);
  expect(doc.body.textContent).not.toContain(emptyText);
});

test("offers both store buttons, as links once the app is in the stores", () => {
  expect(texts(page("full"), "button")).toEqual(["Coming soon on the App Store", "Coming soon on Google Play"]);
  const appStore = "https://apps.apple.com/gb/app/example/id123456789";
  const googlePlay = "https://play.google.com/store/apps/details?id=com.example.app";
  const doc = page("full", { appStore, googlePlay });
  const hrefs = Array.from(doc.querySelectorAll(".stores a"), (a) => a.getAttribute("href"));
  expect(hrefs).toEqual([appStore, googlePlay]);
});

test("says nothing is listed yet when the weekend is empty, still with the store buttons", () => {
  const doc = page("empty");
  expect(doc.querySelectorAll("article")).toHaveLength(0);
  expect(doc.body.textContent).toContain(emptyText);
  expect(doc.querySelectorAll(".stores button")).toHaveLength(2);
});

test("says the listings could not be loaded on an error, with no cards", () => {
  const doc = page("error");
  expect(doc.querySelectorAll("article")).toHaveLength(0);
  expect(doc.body.textContent).toContain("We could not load this weekend's listings. Please try again soon.");
  expect(doc.body.textContent).not.toContain(emptyText);
});

test("carries the fee note, the sources and a link back to the front page", () => {
  const doc = page("full");
  const footer = doc.querySelector("footer")?.textContent ?? "";
  expect(footer).toContain("Sidequest may earn a fee when you book through our links. Your price stays the same.");
  expect(footer).toContain("Listings from Skiddle and Viator. © 2026 Sidequest");
  const back = Array.from(doc.querySelectorAll("a")).find((a) => a.textContent === "Back to the front page");
  expect(back?.getAttribute("href")).toBe("/");
});

test("takes its colours from the tokens", () => {
  expect(page("full").querySelector("style")?.textContent).toContain(`--bg:${colors.background}`);
});
