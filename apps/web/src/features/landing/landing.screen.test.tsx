import type { StoreLinksReply } from "@app/shared";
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

test("shows the eight mockup towns as tiles that open their town pages, with the sample weekend counts", async () => {
  const fetcher = notLive();
  render(<LandingScreen name="Sidequest" bundleId="com.example.sample" links={none} fetcher={fetcher} />);
  const [towns] = within(screen.getByRole("region", { name: "What’s on near you" })).getAllByRole("list");
  if (!towns) throw new Error("no town tiles");
  const tiles = within(towns).getAllByRole("link");
  expect(tiles).toHaveLength(8);
  expect(tiles.map((tile) => tile.textContent)).toEqual([
    "London1 sidequest this weekend",
    expect.stringMatching(/^Manchester/),
    "Leeds18 sidequests this weekend",
    expect.stringMatching(/^Birmingham/),
    expect.stringMatching(/^Glasgow/),
    expect.stringMatching(/^Bristol/),
    expect.stringMatching(/^Edinburgh/),
    expect.stringMatching(/^Liverpool/),
  ]);
  expect(
    within(towns)
      .getByRole("link", { name: /^Leeds/ })
      .getAttribute("href"),
  ).toBe("/whats-on/leeds");
  await vi.waitFor(() => expect(fetcher).toHaveBeenCalled());
});

test("links to every UK town under the tiles, sorted by name", async () => {
  const fetcher = notLive();
  render(<LandingScreen name="Sidequest" bundleId="com.example.sample" links={none} fetcher={fetcher} />);
  const all = screen.getByRole("navigation", { name: "All towns" });
  const links = within(all).getAllByRole("link");
  expect(links).toHaveLength(35);
  expect(links[0]?.textContent).toBe("Aberdeen");
  expect(links.at(-1)?.textContent).toBe("York");
  expect(within(all).getByRole("link", { name: "Stoke-on-Trent" }).getAttribute("href")).toBe(
    "/whats-on/stoke-on-trent",
  );
  await vi.waitFor(() => expect(fetcher).toHaveBeenCalled());
});

test("without sample data the tiles say what's on this weekend, with no counts", async () => {
  const fetcher = notLive();
  render(
    <LandingScreen name="Sidequest" bundleId="com.example.sample" links={none} listings={null} fetcher={fetcher} />,
  );
  const [towns] = within(screen.getByRole("region", { name: "What’s on near you" })).getAllByRole("list");
  if (!towns) throw new Error("no town tiles");
  expect(within(towns).getAllByText("What’s on this weekend")).toHaveLength(8);
  expect(within(towns).queryByText(/sidequests? this weekend/)).toBeNull();
  expect(
    within(towns)
      .getByRole("link", { name: /^Leeds/ })
      .getAttribute("href"),
  ).toBe("/whats-on/leeds");
  expect(screen.queryAllByRole("article")).toHaveLength(0);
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

// Answers the counts address with `counts` (or fails with `fail`) and tells Apple the app is not live yet.
function countsFetcher(answerCounts: () => Response | Promise<Response>) {
  return vi.fn(async (input: RequestInfo | URL) =>
    String(input) === "/town-counts.json" ? answerCounts() : Response.json({ resultCount: 0, results: [] }),
  );
}
const tileTexts = () => {
  const [towns] = within(screen.getByRole("region", { name: "What’s on near you" })).getAllByRole("list");
  if (!towns) throw new Error("no town tiles");
  return within(towns)
    .getAllByRole("link")
    .map((tile) => [tile.getAttribute("href"), tile.querySelector("small")?.textContent]);
};

test("reads the real weekend counts once and shows them on the tiles", async () => {
  const fetcher = countsFetcher(() =>
    Response.json({
      counts: { london: 42, manchester: 1, leeds: 0, birmingham: 7, bristol: 3, edinburgh: 9, liverpool: 2 },
    }),
  );
  render(
    <LandingScreen
      name="Sidequest"
      bundleId="com.example.sample"
      links={none}
      countsUrl="/town-counts.json"
      fetcher={fetcher}
    />,
  );
  await screen.findByText("42 sidequests this weekend");
  expect(tileTexts()).toEqual([
    ["/whats-on/london", "42 sidequests this weekend"],
    ["/whats-on/manchester", "1 sidequest this weekend"],
    ["/whats-on/leeds", "0 sidequests this weekend"],
    ["/whats-on/birmingham", "7 sidequests this weekend"],
    ["/whats-on/glasgow", "What’s on this weekend"],
    ["/whats-on/bristol", "3 sidequests this weekend"],
    ["/whats-on/edinburgh", "9 sidequests this weekend"],
    ["/whats-on/liverpool", "2 sidequests this weekend"],
  ]);
  expect(fetcher.mock.calls.filter(([input]) => String(input) === "/town-counts.json")).toHaveLength(1);
});

test("says what's on this weekend, with no sample numbers, while the counts are on their way", async () => {
  const fetcher = countsFetcher(() => new Promise<Response>(() => {}));
  render(
    <LandingScreen
      name="Sidequest"
      bundleId="com.example.sample"
      links={none}
      countsUrl="/town-counts.json"
      fetcher={fetcher}
    />,
  );
  await vi.waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
  expect(tileTexts().map(([, text]) => text)).toEqual(Array(8).fill("What’s on this weekend"));
});

test("still links every tile to its town, without numbers, when the counts cannot be read", async () => {
  const failures: (() => Response | Promise<Response>)[] = [
    () => Promise.reject(new Error("offline")),
    () => new Response("boom", { status: 503 }),
    () => new Response("<!doctype html>", { status: 200 }),
    () => Response.json({ counts: { london: "lots" } }),
  ];
  for (const failure of failures) {
    const fetcher = countsFetcher(failure);
    const { unmount } = render(
      <LandingScreen
        name="Sidequest"
        bundleId="com.example.sample"
        links={none}
        countsUrl="/town-counts.json"
        fetcher={fetcher}
      />,
    );
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(tileTexts()).toEqual(
      ["london", "manchester", "leeds", "birmingham", "glasgow", "bristol", "edinburgh", "liverpool"].map((slug) => [
        `/whats-on/${slug}`,
        "What’s on this weekend",
      ]),
    );
    unmount();
  }
});

// Answers the site's own store links address with `links` and Apple's lookup with `apple`.
function linksFetcher(links: () => Response | Promise<Response>, apple: unknown = { resultCount: 0, results: [] }) {
  return vi.fn(async (input: RequestInfo | URL) =>
    String(input) === "/whats-on/store-links.json" ? links() : Response.json(apple),
  );
}
const withLinksUrl = (fetcher: typeof fetch, links: StoreLinksReply = none) => (
  <LandingScreen
    name="Sidequest"
    bundleId="com.example.sample"
    links={links}
    linksUrl="/whats-on/store-links.json"
    fetcher={fetcher}
  />
);

test("shows the store links the site found, for both stores, without asking Apple", async () => {
  const fetcher = linksFetcher(() => Response.json({ appStore: url, googlePlay: playUrl }));
  render(withLinksUrl(fetcher));
  expect((await screen.findByRole("link", { name: "Download on the App Store" })).getAttribute("href")).toBe(url);
  expect(screen.getByRole("link", { name: "Get it on Google Play" }).getAttribute("href")).toBe(playUrl);
  expect(fetcher.mock.calls.map(([input]) => String(input))).toEqual(["/whats-on/store-links.json"]);
});

test("says coming soon when the site found the app in neither store, without asking Apple", async () => {
  const fetcher = linksFetcher(() => Response.json(none));
  render(withLinksUrl(fetcher));
  await vi.waitFor(() => expect(fetcher).toHaveBeenCalled());
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(screen.getByRole("button", { name: "Coming soon on the App Store" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Coming soon on Google Play" })).toBeTruthy();
  expect(fetcher).toHaveBeenCalledTimes(1);
});

test("asks Apple itself when the site's store links cannot be read", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const failures: (() => Response | Promise<Response>)[] = [
    () => Promise.reject(new Error("offline")),
    () => new Response("boom", { status: 503 }),
    () => new Response("<!doctype html>"),
    () => Response.json({ appStore: "javascript:alert(1)", googlePlay: null }),
  ];
  for (const failure of failures) {
    const fetcher = linksFetcher(failure, { resultCount: 1, results: [{ trackViewUrl: url }] });
    const { unmount } = render(withLinksUrl(fetcher));
    expect((await screen.findByRole("link", { name: "Download on the App Store" })).getAttribute("href")).toBe(url);
    expect(screen.getByRole("button", { name: "Coming soon on Google Play" })).toBeTruthy();
    unmount();
  }
  warn.mockRestore();
});

test("a link set by hand wins over the one the site found, and with both set nothing is asked", async () => {
  const byHand = "https://apps.apple.com/gb/app/by-hand/id1";
  const fetcher = linksFetcher(() => Response.json({ appStore: url, googlePlay: playUrl }));
  const { unmount } = render(withLinksUrl(fetcher, { appStore: byHand, googlePlay: null }));
  await screen.findByRole("link", { name: "Get it on Google Play" });
  expect(screen.getByRole("link", { name: "Download on the App Store" }).getAttribute("href")).toBe(byHand);
  unmount();
  fetcher.mockClear();
  render(withLinksUrl(fetcher, { appStore: byHand, googlePlay: playUrl }));
  expect(fetcher).not.toHaveBeenCalled();
});
