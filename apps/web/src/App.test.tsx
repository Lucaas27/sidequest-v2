import { render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { App } from "./App";

test("/ is the front page that sends people to the app", () => {
  render(<App path="/" mode="production" />);
  expect(screen.getByRole("heading", { level: 1, name: "Go off script." })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Coming soon on the App Store" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Coming soon on Google Play" })).toBeTruthy();
});

test("any other address shows the front page too, now the template home page is gone", () => {
  render(<App path="/home" mode="production" />);
  expect(screen.getByRole("heading", { level: 1, name: "Go off script." })).toBeTruthy();
  expect(screen.queryByText("First sample item")).toBeNull();
});

test("/dev shows the dev page outside production", async () => {
  render(<App path="/dev" mode="development" />);
  expect(await screen.findByText("Developer")).toBeTruthy();
});

test("/dev falls back to the front page in production", () => {
  render(<App path="/dev" mode="production" />);
  expect(screen.queryByText("Developer")).toBeNull();
  expect(screen.getByRole("heading", { level: 1, name: "Go off script." })).toBeTruthy();
});

afterEach(() => {
  vi.restoreAllMocks();
});

test("the front page tiles show the weekend counts the site serves at /town-counts.json", async () => {
  const fetch = vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async (input) =>
      String(input) === "/town-counts.json"
        ? Response.json({ counts: { leeds: 12 } })
        : Response.json({ resultCount: 0, results: [] }),
    );
  render(<App path="/" mode="production" />);
  expect(await screen.findByText("12 sidequests this weekend")).toBeTruthy();
  expect(fetch.mock.calls.map(([input]) => String(input))).toContain("/town-counts.json");
});

test("the front page shows the store links the site serves at /whats-on/store-links.json", async () => {
  const googlePlay = "https://play.google.com/store/apps/details?id=com.example.sample";
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) =>
    String(input) === "/whats-on/store-links.json"
      ? Response.json({ appStore: null, googlePlay })
      : Response.json({ counts: {} }),
  );
  render(<App path="/" mode="production" />);
  const link = await screen.findByRole("link", { name: "Get it on Google Play" });
  expect(link.getAttribute("href")).toBe(googlePlay);
});
