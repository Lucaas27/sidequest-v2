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

test("jump-to-state shows the store buttons as links once the app is in the stores", () => {
  render(<DevPage mode="staging" />);
  fireEvent.click(screen.getByText("Front page: in stores"));
  expect(screen.getByRole("link", { name: "Download on the App Store" })).toBeTruthy();
  expect(screen.getByRole("link", { name: "Get it on Google Play" })).toBeTruthy();
});
