import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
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
