import { colors, darkColors } from "@app/ui";
import { render, screen, within } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { LandingScreen } from "./landing.screen";

const answer = (body: unknown) => vi.fn(async (_input: RequestInfo | URL) => new Response(JSON.stringify(body)));
const notLive = () => answer({ resultCount: 0, results: [] });
const url = "https://apps.apple.com/us/app/sample/id123456789";
const playUrl = "https://play.google.com/store/apps/details?id=com.example.sample";
const none = { appStore: null, googlePlay: null };

test("says 'Go off script.' with the logo and a way into the app", async () => {
  const fetcher = notLive();
  render(<LandingScreen name="Sidequest" bundleId="com.example.sample" links={none} fetcher={fetcher} />);
  expect(screen.getByRole("heading", { level: 1, name: "Go off script." })).toBeTruthy();
  expect(screen.getByText("Sidequest")).toBeTruthy();
  expect(screen.getByRole("img", { name: "Sidequest Loop mark" })).toBeTruthy();
  expect(screen.getByRole("link", { name: "Open the app" }).getAttribute("href")).toBe("#get-the-app");
  expect(
    screen.getByText(
      "Find something to do near you, tonight or this weekend. Gigs, tours, markets and days out across the UK.",
    ),
  ).toBeTruthy();
  await vi.waitFor(() => expect(fetcher).toHaveBeenCalled());
});

test("shows both store buttons as coming soon while neither store has the app", async () => {
  const fetcher = notLive();
  render(<LandingScreen name="Sidequest" bundleId="com.example.sample" links={none} fetcher={fetcher} />);
  expect(screen.getByRole("button", { name: "Coming soon on the App Store" })).toHaveProperty("disabled", true);
  expect(screen.getByRole("button", { name: "Coming soon on Google Play" })).toHaveProperty("disabled", true);
  await vi.waitFor(() => expect(fetcher).toHaveBeenCalled());
  expect(screen.queryByRole("link", { name: /App Store|Google Play/ })).toBeNull();
});

test("links to Google Play once a link is set", async () => {
  const fetcher = notLive();
  render(
    <LandingScreen
      name="Sidequest"
      bundleId="com.example.sample"
      links={{ appStore: null, googlePlay: playUrl }}
      fetcher={fetcher}
    />,
  );
  expect(screen.getByRole("link", { name: "Get it on Google Play" }).getAttribute("href")).toBe(playUrl);
  await vi.waitFor(() => expect(fetcher).toHaveBeenCalled());
});

test("shows eight town tiles with their weekend counts from the sample data, as plain tiles", async () => {
  const fetcher = notLive();
  render(<LandingScreen name="Sidequest" bundleId="com.example.sample" links={none} fetcher={fetcher} />);
  const towns = screen.getByRole("region", { name: "What’s on near you" });
  const tiles = within(towns).getAllByRole("listitem");
  expect(tiles).toHaveLength(8);
  expect(within(towns).getByText("Leeds")).toBeTruthy();
  expect(within(towns).getByText("18 sidequests this weekend")).toBeTruthy();
  expect(within(towns).getByText("London")).toBeTruthy();
  expect(within(towns).queryAllByRole("link")).toHaveLength(0);
  await vi.waitFor(() => expect(fetcher).toHaveBeenCalled());
});

test("shows three sample cards written with the shared text rules", async () => {
  const fetcher = notLive();
  render(<LandingScreen name="Sidequest" bundleId="com.example.sample" links={none} fetcher={fetcher} />);
  const cards = screen.getByRole("region", { name: "Sample sidequests" });
  expect(within(cards).getAllByRole("article")).toHaveLength(3);
  expect(within(cards).getByText("Christmas Night Market and Live Folk")).toBeTruthy();
  expect(within(cards).getByText("Today, 19:30")).toBeTruthy();
  expect(within(cards).getByText("From £12")).toBeTruthy();
  await vi.waitFor(() => expect(fetcher).toHaveBeenCalled());
});

test("explains the three steps and carries the fee note, sources and copyright", async () => {
  const fetcher = notLive();
  render(<LandingScreen name="Sidequest" bundleId="com.example.sample" links={none} fetcher={fetcher} />);
  const steps = screen.getByRole("region", { name: "Three taps to a plan" });
  expect(within(steps).getByRole("heading", { name: "Pick your town" })).toBeTruthy();
  expect(within(steps).getByRole("heading", { name: "Say how you feel" })).toBeTruthy();
  expect(within(steps).getByRole("heading", { name: "Book with the organiser" })).toBeTruthy();
  expect(within(steps).getByText("One button opens their site. We never take your payment.")).toBeTruthy();
  expect(
    screen.getByText("Sidequest may earn a fee when you book through our links. Your price stays the same."),
  ).toBeTruthy();
  expect(screen.getByText("Listings from Skiddle and Viator. © 2026 Sidequest")).toBeTruthy();
  await vi.waitFor(() => expect(fetcher).toHaveBeenCalled());
});

test("takes its colours from the tokens and switches to the dark ones in dark mode", async () => {
  const fetcher = notLive();
  const { container } = render(
    <LandingScreen name="Sidequest" bundleId="com.example.sample" links={none} fetcher={fetcher} />,
  );
  const css = container.querySelector("style")?.textContent ?? "";
  expect(css).toContain(`--bg:${colors.background}`);
  expect(css).toMatch(new RegExp(`prefers-color-scheme: ?dark[^}]*--bg:${darkColors.background}`));
  expect(css).toContain("min-width:900px");
  await vi.waitFor(() => expect(fetcher).toHaveBeenCalled());
});

test("asks Apple for the app by its bundle ID and links to the store page once it is live", async () => {
  const fetcher = answer({ resultCount: 1, results: [{ trackViewUrl: url }] });
  render(<LandingScreen name="Sidequest" bundleId="com.example.sample" links={none} fetcher={fetcher} />);
  const link = await screen.findByRole("link", { name: "Download on the App Store" });
  expect(link.getAttribute("href")).toBe(url);
  expect(String(fetcher.mock.calls[0]?.[0])).toBe(
    "https://itunes.apple.com/lookup?bundleId=com.example.sample&country=gb",
  );
});

test("asks about another storefront when it is told to", async () => {
  const fetcher = notLive();
  render(<LandingScreen name="Sidequest" bundleId="com.example.sample" links={none} country="us" fetcher={fetcher} />);
  await vi.waitFor(() => expect(fetcher).toHaveBeenCalled());
  expect(String(fetcher.mock.calls[0]?.[0])).toContain("&country=us");
});

test("stays on coming soon when Apple cannot be reached", async () => {
  const fetcher = vi.fn(async (_input: RequestInfo | URL): Promise<Response> => {
    throw new Error("offline");
  });
  render(<LandingScreen name="Sidequest" bundleId="com.example.sample" links={none} fetcher={fetcher} />);
  await vi.waitFor(() => expect(fetcher).toHaveBeenCalled());
  expect(screen.getByRole("button", { name: "Coming soon on the App Store" })).toBeTruthy();
});

test("uses an App Store link set by hand and asks Apple nothing", () => {
  const fetcher = notLive();
  render(
    <LandingScreen
      name="Sidequest"
      bundleId="com.example.sample"
      links={{ appStore: url, googlePlay: null }}
      fetcher={fetcher}
    />,
  );
  expect(screen.getByRole("link", { name: "Download on the App Store" }).getAttribute("href")).toBe(url);
  expect(fetcher).not.toHaveBeenCalled();
});

test("shows the listings it is given, so the developer page can show empty and full", async () => {
  const fetcher = notLive();
  render(<LandingScreen name="Sidequest" bundleId="com.example.sample" links={none} listings={[]} fetcher={fetcher} />);
  expect(screen.queryAllByRole("article")).toHaveLength(0);
  expect(screen.getAllByText("0 sidequests this weekend")).toHaveLength(8);
  await vi.waitFor(() => expect(fetcher).toHaveBeenCalled());
});
