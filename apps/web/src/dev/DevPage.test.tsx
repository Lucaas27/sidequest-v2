import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import DevPage, { devPageEnabled } from "./DevPage";

test("the page module reports itself disabled in production and when the mode is unset", () => {
  expect(devPageEnabled("production")).toBe(false);
  expect(devPageEnabled(undefined)).toBe(false);
});

test("the page renders nothing when disabled", () => {
  const { container } = render(<DevPage mode="production" />);
  expect(container.innerHTML).toBe("");
});

test("jump-to-state shows the front page with fake listings", () => {
  render(<DevPage mode="staging" />);
  fireEvent.click(screen.getByText("Front page: few"));
  expect(screen.getByText("Fake listing 1")).toBeTruthy();
  expect(screen.getAllByRole("article")).toHaveLength(3);
  fireEvent.click(screen.getByText("Front page: empty"));
  expect(screen.queryAllByRole("article")).toHaveLength(0);
  expect(screen.getAllByText("0 sidequests this weekend")).toHaveLength(8);
});

test("jump-to-state shows the front page with no sample data, so the tiles have no counts", () => {
  render(<DevPage mode="staging" />);
  fireEvent.click(screen.getByText("Front page: no sample data"));
  expect(screen.queryAllByRole("article")).toHaveLength(0);
  expect(screen.getAllByText("What’s on this weekend")).toHaveLength(8);
});

test("jump-to-state shows the store buttons as links once the app is in the stores", () => {
  render(<DevPage mode="staging" />);
  fireEvent.click(screen.getByText("Front page: in stores"));
  expect(screen.getByRole("link", { name: "Download on the App Store" })).toBeTruthy();
  expect(screen.getByRole("link", { name: "Get it on Google Play" })).toBeTruthy();
});

test("jump-to-state shows a town page once the app is in the stores", () => {
  render(<DevPage mode="staging" />);
  fireEvent.click(screen.getByText("Town page: in stores"));
  expect(screen.getByRole("heading", { level: 1, name: "What's on in Leeds this weekend" })).toBeTruthy();
  expect(screen.getAllByRole("article").length).toBeGreaterThan(3);
  expect(screen.getByRole("link", { name: "Download on the App Store" })).toBeTruthy();
  expect(screen.getByRole("link", { name: "Get it on Google Play" })).toBeTruthy();
});

test("jump-to-state shows the Leeds town page full, empty and with an error", () => {
  render(<DevPage mode="staging" />);
  fireEvent.click(screen.getByText("Town page: full"));
  expect(screen.getByRole("heading", { level: 1, name: "What's on in Leeds this weekend" })).toBeTruthy();
  expect(screen.getByText("Saturday 19 and Sunday 20 December")).toBeTruthy();
  expect(screen.getAllByRole("article").length).toBeGreaterThan(3);
  expect(screen.getByText("Fake listing 2")).toBeTruthy();
  fireEvent.click(screen.getByText("Town page: empty"));
  expect(screen.queryAllByRole("article")).toHaveLength(0);
  expect(screen.getByText("Nothing listed for this weekend yet. The app shows what is on every day.")).toBeTruthy();
  fireEvent.click(screen.getByText("Town page: error"));
  expect(screen.queryAllByRole("article")).toHaveLength(0);
  expect(screen.getByText("We could not load this weekend's listings. Please try again soon.")).toBeTruthy();
  fireEvent.click(screen.getByText("Town page: not found"));
  expect(screen.getByRole("heading", { level: 1, name: "We could not find that town" })).toBeTruthy();
  fireEvent.click(screen.getByText("Front page: few"));
  expect(screen.getByRole("heading", { level: 1, name: "Go off script." })).toBeTruthy();
});

test("jump-to-state shows a pick's page full, gone and with an error", () => {
  render(<DevPage mode="staging" />);
  fireEvent.click(screen.getByText("Pick page: full"));
  expect(screen.getByRole("heading", { level: 1, name: "Fake listing 1" })).toBeTruthy();
  expect(screen.getByRole("link", { name: "Open in the app" })).toBeTruthy();
  fireEvent.click(screen.getByText("Pick page: gone"));
  expect(screen.getByRole("heading", { level: 1, name: "This one has gone" })).toBeTruthy();
  fireEvent.click(screen.getByText("Pick page: error"));
  expect(screen.getByRole("heading", { level: 1, name: "We couldn’t load this" })).toBeTruthy();
  fireEvent.click(screen.getByText("Town page: full"));
  expect(screen.getByRole("heading", { level: 1, name: "What's on in Leeds this weekend" })).toBeTruthy();
  fireEvent.click(screen.getByText("Pick page: full"));
  fireEvent.click(screen.getByText("Front page: few"));
  expect(screen.getByRole("heading", { level: 1, name: "Go off script." })).toBeTruthy();
});
