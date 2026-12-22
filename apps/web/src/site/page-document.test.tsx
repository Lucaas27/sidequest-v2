import { readFileSync } from "node:fs";
import { renderToString } from "react-dom/server";
import { expect, test } from "vitest";
import { LoopMark } from "./loop-mark";
import { PageDocument } from "./page-document";

const parse = (html: string) => new DOMParser().parseFromString(html, "text/html");

test("a page sent by the server links to the tab icon and the home screen icon", () => {
  const { head } = parse(renderToString(<PageDocument title="Leeds" />));
  expect(head.querySelector('link[rel="icon"]')?.getAttribute("href")).toBe("/icon.svg");
  expect(head.querySelector('link[rel="icon"]')?.getAttribute("type")).toBe("image/svg+xml");
  expect(head.querySelector('link[rel="apple-touch-icon"]')?.getAttribute("href")).toBe("/apple-touch-icon.png");
});

test("the tab icon is the same drawing as the logo on the page", () => {
  const shapes = (html: string) =>
    [...parse(html).querySelectorAll("svg > :not(title)")].map((shape) => [
      shape.tagName,
      Object.fromEntries([...shape.attributes].map(({ name, value }) => [name, value])),
    ]);
  const icon = shapes(readFileSync("public/icon.svg", "utf8"));
  expect(icon).toHaveLength(4);
  expect(icon).toEqual(shapes(renderToString(<LoopMark name="Sidequest" />)));
});
