import { defaultPhoneState, sampleListings, setFamilyFirst, toUkDateTime } from "@app/shared";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { act, fireEvent, renderRouter, screen, within } from "expo-router/testing-library";
import { keptAccountKey } from "../../store/account.logic";
import { keptListingsKey } from "../../store/listings.logic";
import { PHONE_STATE_KEY } from "../../store/phone-state";
import { allOn } from "../../test/sign-in-server.fake";

// The real app/ folder, so Explore is tested inside the real tabs and root layout with the sample data.
const appDir = "./app";

let fetchSpy: jest.SpyInstance;
// The calls for listings only; the app also asks the server whether sign-in is on.
const listingCalls = () => fetchSpy.mock.calls.filter(([url]) => String(url).includes("/listings?"));

beforeEach(async () => {
  jest.restoreAllMocks();
  await AsyncStorage.clear();
  fetchSpy = jest.spyOn(globalThis, "fetch").mockImplementation(() => Promise.reject(new Error("no network in tests")));
});

async function openExplore() {
  await renderRouter(appDir, { initialUrl: "/" });
  await screen.findByRole("header", { name: "What’s on tonight" });
}

const cardCount = (testID: string) => within(screen.getByTestId(testID)).queryAllByTestId("listing-card").length;

test("shows Leeds on the sample Friday evening, like the mockup, without going online", async () => {
  await openExplore();
  expect(screen.getByLabelText("Change town, now Leeds")).toBeTruthy();
  expect(screen.getByText("Friday 18 December · 7 sidequests near you")).toBeTruthy();
  for (const day of ["Today", "Tomorrow", "This weekend", "Mon", "Tue", "Wed", "Thu", "Every week"]) {
    expect(screen.getByRole("button", { name: day })).toBeTruthy();
  }
  expect(screen.getByRole("button", { name: "Today" }).props.accessibilityState).toMatchObject({ selected: true });
  expect(screen.getByText("3 of 3 free picks left today.")).toBeTruthy();
  expect(screen.getByRole("header", { name: "New this week" })).toBeTruthy();
  expect(screen.getByRole("header", { name: "Tonight near you" })).toBeTruthy();
  expect(screen.getByText("Sorted by start time")).toBeTruthy();
  const results = within(screen.getByTestId("explore-results"));
  expect(results.getByText("Christmas Night Market and Live Folk")).toBeTruthy();
  expect(results.getByText("Today, until 22:00")).toBeTruthy();
  expect(results.getByText("Late jazz at the Cellar Room")).toBeTruthy();
  expect(cardCount("explore-results")).toBe(7);
  expect(within(screen.getByTestId("explore-new")).getByText("Late opening: winter print fair")).toBeTruthy();
  expect(fetchSpy).not.toHaveBeenCalled();
});

test("tapping This weekend shows only weekend things and keeps the choice", async () => {
  await openExplore();
  await fireEvent.press(screen.getByRole("button", { name: "This weekend" }));
  expect(await screen.findByRole("header", { name: "What’s on this weekend" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "This weekend" }).props.accessibilityState).toMatchObject({
    selected: true,
  });
  const results = within(screen.getByTestId("explore-results"));
  expect(results.getByText("Candlelit carols at Leeds Town Hall")).toBeTruthy();
  expect(results.getByText("Kids science Saturday: space")).toBeTruthy();
  expect(results.queryByText("Late jazz at the Cellar Room")).toBeNull();
  expect(results.queryByText("Christmas Night Market and Live Folk")).toBeNull();
  expect(screen.getByText("Friday 18 December · 18 sidequests near you")).toBeTruthy();
  const stored = JSON.parse((await AsyncStorage.getItem(PHONE_STATE_KEY)) ?? "{}");
  expect(stored.filters.day).toBe("weekend");
});

test("things without a date show only under Dates not confirmed, at the bottom, with the explainer", async () => {
  await openExplore();
  for (const day of ["Today", "This weekend"]) {
    await fireEvent.press(screen.getByRole("button", { name: day }));
    const tbc = within(screen.getByTestId("explore-dates-not-confirmed"));
    expect(tbc.getByRole("header", { name: "Dates not confirmed" })).toBeTruthy();
    expect(
      tbc.getByText(
        "These are coming up, but the organiser hasn’t set a date yet. We list them here instead of guessing.",
      ),
    ).toBeTruthy();
    expect(tbc.getByText("Kirkstall Abbey winter light trail")).toBeTruthy();
    expect(tbc.getByText("Kirkstall · 4.5 km · Free")).toBeTruthy();
    for (const other of ["explore-results", "explore-new"]) {
      expect(within(screen.getByTestId(other)).queryByText("Kirkstall Abbey winter light trail")).toBeNull();
    }
  }
});

test("a card opens Details, and the buttons open the quiz, Profile and the map", async () => {
  await openExplore();
  await fireEvent.press(within(screen.getByTestId("explore-results")).getByText("Late jazz at the Cellar Room"));
  const jazz = sampleListings().find((l) => l.title === "Late jazz at the Cellar Room");
  expect(screen).toHavePathname(`/listing/${jazz?.id}`);

  await openExplore();
  await fireEvent.press(screen.getByRole("button", { name: "Help me choose" }));
  expect(screen).toHavePathname("/quiz");

  await openExplore();
  await openExplore();
  await fireEvent.press(screen.getByRole("button", { name: "Show on map" }));
  expect(screen).toHavePathname("/map");
});

test("Join free opens the sign-in sheet on Profile, and again after closing it", async () => {
  await openExplore();
  for (let i = 0; i < 2; i++) {
    await fireEvent.press(await screen.findByRole("button", { name: "Join free" }));
    expect(screen).toHavePathname("/profile");
    const sheet = within(await screen.findByTestId("sheet"));
    expect(sheet.getByText("Accounts are coming soon")).toBeTruthy();
    await fireEvent.press(sheet.getByRole("button", { name: "OK" }));
    expect(screen.queryByTestId("sheet")).toBeNull();
    await act(() => router.navigate("/"));
  }
});

test("signed in, there is no free picks note", async () => {
  process.env.EXPO_PUBLIC_API_URL = "https://api.example.com";
  try {
    // No network: the phone uses the listings and the account it kept.
    const listings = sampleListings().map((l) => ({ ...l, start: null, end: null, recurring: null }));
    const day = toUkDateTime(new Date());
    const today = { ...listings[0], start: day, end: toUkDateTime(new Date(Date.now() + 3_600_000)) };
    const reply = { listings: [today], fetchedAt: day, sources: { skiddle: "ok", viator: "ok" } };
    await AsyncStorage.setItem(keptListingsKey("leeds"), JSON.stringify(reply));
    await AsyncStorage.setItem(PHONE_STATE_KEY, JSON.stringify({ ...defaultPhoneState(), townPicked: true }));
    await renderRouter(appDir, { initialUrl: "/" });
    expect(await screen.findByTestId("explore-results")).toBeTruthy();
    expect(screen.getByText(/free picks left today/)).toBeTruthy();

    const account = { options: allOn, email: "sam@example.com" };
    await AsyncStorage.setItem(keptAccountKey, JSON.stringify(account));
    await renderRouter(appDir, { initialUrl: "/" });
    expect(await screen.findByTestId("explore-results")).toBeTruthy();
    expect(screen.queryByText(/free picks left today/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Join free" })).toBeNull();
  } finally {
    delete process.env.EXPO_PUBLIC_API_URL;
  }
});

test("a heart on a card saves it on the phone", async () => {
  await openExplore();
  const results = within(screen.getByTestId("explore-results"));
  await fireEvent.press(results.getAllByRole("button", { name: "Save" })[0]);
  expect(await results.findByRole("button", { name: "Saved" })).toBeTruthy();
  const stored = JSON.parse((await AsyncStorage.getItem(PHONE_STATE_KEY)) ?? "{}");
  expect(stored.savedIds).toHaveLength(1);
});

test("shows the loading cards while the kept choices are still being read", async () => {
  let finish: (value: string | null) => void = () => {};
  jest.spyOn(AsyncStorage, "getItem").mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  await renderRouter(appDir, { initialUrl: "/" });
  expect(await screen.findByText("Finding sidequests near Leeds…")).toBeTruthy();
  expect(screen.getAllByTestId("explore-skeleton", { includeHiddenElements: true })).toHaveLength(3);
  await act(async () => finish(null));
  expect(await screen.findByTestId("explore-results")).toBeTruthy();
});

const pill = (name: string) => screen.getByRole("button", { name });

async function choose(pillName: string, choice: string) {
  await fireEvent.press(pill(pillName));
  await fireEvent.press(within(screen.getByTestId("sheet")).getByRole("button", { name: choice }));
  await fireEvent.press(within(screen.getByTestId("sheet")).getByRole("button", { name: /^Show \d+ sidequests?$/ }));
}

test("choosing Under £20 removes dearer cards and marks the pill", async () => {
  await openExplore();
  const results = within(screen.getByTestId("explore-results"));
  expect(results.getByText("Christmas cocktail masterclass")).toBeTruthy();
  await fireEvent.press(pill("Any budget"));
  expect(screen.getByRole("header", { name: "Budget" })).toBeTruthy();
  await fireEvent.press(within(screen.getByTestId("sheet")).getByRole("button", { name: "Under £20" }));
  // The list updates behind the sheet straight away; the button says how many are left.
  expect(screen.getByRole("button", { name: "Show 6 sidequests" })).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Show 6 sidequests" }));
  expect(screen.queryByTestId("sheet")).toBeNull();
  expect(results.queryByText("Christmas cocktail masterclass")).toBeNull();
  expect(results.getByText("Late jazz at the Cellar Room")).toBeTruthy();
  expect(cardCount("explore-results")).toBe(6);
  expect(pill("Under £20").props.accessibilityState).toMatchObject({ selected: true });
  expect(screen.getByText("Friday 18 December · 6 sidequests near you")).toBeTruthy();
});

test("Under £20 and Within 10 km are still set after reopening the app", async () => {
  await openExplore();
  await choose("Any budget", "Under £20");
  await choose("Any distance", "Within 10 km");
  expect(pill("Within 10 km").props.accessibilityState).toMatchObject({ selected: true });
  const stored = JSON.parse((await AsyncStorage.getItem(PHONE_STATE_KEY)) ?? "{}");
  expect(stored.filters).toMatchObject({ budget: "under20", maxKm: 10 });

  // A fresh render reads the kept choices back from the phone, as a reopened app does.
  await openExplore();
  expect(pill("Under £20").props.accessibilityState).toMatchObject({ selected: true });
  expect(pill("Within 10 km").props.accessibilityState).toMatchObject({ selected: true });
  expect(cardCount("explore-results")).toBe(6);
});

test("a nearer distance removes cards further away", async () => {
  await openExplore();
  await fireEvent.press(screen.getByRole("button", { name: "This weekend" }));
  const results = within(screen.getByTestId("explore-results"));
  expect(results.getByText("Kids science Saturday: space")).toBeTruthy();
  await choose("Any distance", "Within 2 km");
  expect(results.queryByText("Kids science Saturday: space")).toBeNull();
  expect(results.getByText("Candlelit carols at Leeds Town Hall")).toBeTruthy();
});

test("All filters shows time, budget, mood and distance, and moods can be several", async () => {
  await openExplore();
  await fireEvent.press(pill("All filters"));
  const sheet = within(screen.getByTestId("sheet"));
  for (const title of ["All filters", "Time", "Budget", "Mood", "Distance"]) {
    expect(sheet.getByRole("header", { name: title })).toBeTruthy();
  }
  await fireEvent.press(sheet.getByRole("button", { name: "Chilled" }));
  await fireEvent.press(sheet.getByRole("button", { name: "Lively" }));
  expect(sheet.getByRole("button", { name: "Chilled" }).props.accessibilityState).toMatchObject({ selected: true });
  expect(sheet.getByRole("button", { name: "Lively" }).props.accessibilityState).toMatchObject({ selected: true });
  await fireEvent.press(sheet.getByRole("button", { name: "Close" }));
  expect(pill("Chilled, Lively").props.accessibilityState).toMatchObject({ selected: true });
});

test("Clear all in the All filters sheet unselects every choice, keeps the sheet open and shows more results", async () => {
  await openExplore();
  await fireEvent.press(pill("All filters"));
  let sheet = within(screen.getByTestId("sheet"));
  // Nothing is on yet, so there is nothing to clear.
  expect(sheet.queryByRole("button", { name: "Clear all" })).toBeNull();
  await fireEvent.press(sheet.getByRole("button", { name: "Chilled" }));
  await fireEvent.press(sheet.getByRole("button", { name: "Under £20" }));
  sheet = within(screen.getByTestId("sheet"));
  const narrowed = sheet.getByRole("button", { name: /^Show \d+ sidequests?$/ }).props.accessibilityLabel as string;

  await fireEvent.press(sheet.getByRole("button", { name: "Clear all" }));
  sheet = within(screen.getByTestId("sheet"));
  expect(sheet.getByRole("header", { name: "All filters" })).toBeTruthy();
  for (const name of ["Any time", "Any budget", "Any distance"]) {
    expect(sheet.getByRole("button", { name }).props.accessibilityState).toMatchObject({ selected: true });
  }
  for (const name of ["Chilled", "Under £20"]) {
    expect(sheet.getByRole("button", { name }).props.accessibilityState).toMatchObject({ selected: false });
  }
  expect(sheet.queryByRole("button", { name: "Clear all" })).toBeNull();
  const count = (label: string) => Number(label.match(/\d+/)?.[0]);
  expect(sheet.getByRole("button", { name: "Show 7 sidequests" })).toBeTruthy();
  expect(count(narrowed)).toBeLessThan(7);
});

test("a single filter pill's sheet has no Clear all link", async () => {
  await openExplore();
  await choose("Any budget", "Free");
  await fireEvent.press(pill("Free"));
  expect(within(screen.getByTestId("sheet")).queryByRole("button", { name: "Clear all" })).toBeNull();
});

test("Clear filters on an empty Explore brings results back on the same day and keeps family picks first", async () => {
  // Family picks first is on in Profile, and a whole free day leaves nothing tonight.
  const start = setFamilyFirst(defaultPhoneState(), true);
  const stored = { ...start, filters: { ...start.filters, time: "wholeDay", budget: "free" } };
  await AsyncStorage.setItem(PHONE_STATE_KEY, JSON.stringify(stored));
  await renderRouter(appDir, { initialUrl: "/" });
  expect(await screen.findByRole("header", { name: "Nothing free tonight" })).toBeTruthy();

  await fireEvent.press(screen.getByRole("button", { name: "Clear filters" }));
  expect(await screen.findByRole("header", { name: "What’s on tonight" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Today" }).props.accessibilityState).toMatchObject({ selected: true });
  expect(cardCount("explore-results")).toBe(7);
  const kept = JSON.parse((await AsyncStorage.getItem(PHONE_STATE_KEY)) ?? "{}");
  expect(kept.filters).toMatchObject({
    day: "today",
    time: "any",
    budget: "any",
    moods: [],
    maxKm: "any",
    familyFirst: true,
  });
  expect(kept.familyFirst).toBe(true);
});

test("a Clear all chip shows while a filter is on, and turns every filter off but keeps the day", async () => {
  await openExplore();
  expect(screen.queryByRole("button", { name: "Clear all" })).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "This weekend" }));
  await choose("Any budget", "Under £20");
  expect(screen.getByRole("button", { name: "Clear all" })).toBeTruthy();
  await choose("Mood", "Chilled");
  expect(pill("Under £20").props.accessibilityState).toMatchObject({ selected: true });
  expect(pill("Chilled").props.accessibilityState).toMatchObject({ selected: true });

  await fireEvent.press(screen.getByRole("button", { name: "Clear all" }));
  for (const name of ["Any time", "Any budget", "Mood", "Any distance"]) {
    expect(pill(name).props.accessibilityState).toMatchObject({ selected: false });
  }
  expect(screen.getByRole("button", { name: "This weekend" }).props.accessibilityState).toMatchObject({
    selected: true,
  });
  expect(screen.queryByRole("button", { name: "Clear all" })).toBeNull();
  const kept = JSON.parse((await AsyncStorage.getItem(PHONE_STATE_KEY)) ?? "{}");
  expect(kept.filters).toMatchObject({ day: "weekend", time: "any", budget: "any", moods: [], maxKm: "any" });
});

test("the town sheet lists London first with location off, and choosing a town changes the heading", async () => {
  await openExplore();
  await fireEvent.press(screen.getByLabelText("Change town, now Leeds"));
  const sheet = within(screen.getByTestId("sheet"));
  expect(sheet.getByRole("header", { name: "Choose a town" })).toBeTruthy();
  expect(sheet.getByText("If it’s off, we show London")).toBeTruthy();
  expect(sheet.getByRole("switch", { name: "Use my location" }).props.value).toBe(false);
  const rows = sheet.getAllByTestId("town-row").map((r) => r.props.accessibilityLabel);
  expect(rows).toEqual(["London", "Birmingham", "Bristol", "Manchester", "Leeds", "Liverpool", "Edinburgh", "Glasgow"]);
  expect(sheet.getByRole("button", { name: "Leeds" }).props.accessibilityState).toMatchObject({ selected: true });

  await fireEvent.press(sheet.getByRole("button", { name: "Manchester" }));
  expect(screen.queryByTestId("sheet")).toBeNull();
  expect(screen.getByLabelText("Change town, now Manchester")).toBeTruthy();
  expect(screen.getByText("Friday 18 December · 1 sidequest near you")).toBeTruthy();
  expect(within(screen.getByTestId("explore-results")).getByText("Albert Square Christmas market")).toBeTruthy();
  const stored = JSON.parse((await AsyncStorage.getItem(PHONE_STATE_KEY)) ?? "{}");
  expect(stored.townSlug).toBe("manchester");
});

describe("developer screen", () => {
  async function openState(name: string) {
    await renderRouter(appDir, { initialUrl: "/dev" });
    await fireEvent.press(screen.getByText(`Explore: ${name}`));
    expect(screen).toHavePathname("/");
  }

  afterEach(async () => {
    // Back to real data, so one test's preview does not leak into the next.
    await renderRouter(appDir, { initialUrl: "/dev" });
    await fireEvent.press(screen.getByText("Explore: real data"));
  });

  test("opens the empty version", async () => {
    await openState("empty");
    expect(await screen.findByRole("header", { name: "Nothing on tonight" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Show this weekend" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Clear filters" })).toBeTruthy();
  });

  test("opens the loading version", async () => {
    await openState("loading");
    expect(await screen.findByText("Finding sidequests near Leeds…")).toBeTruthy();
    expect(screen.getAllByTestId("explore-skeleton", { includeHiddenElements: true })).toHaveLength(3);
  });

  test("opens the error version", async () => {
    await openState("error");
    expect(await screen.findByRole("header", { name: "We couldn’t load what’s on" })).toBeTruthy();
    expect(
      screen.getByText("Check your connection and try again. Sidequests you’ve saved still open without a signal."),
    ).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Open saved" }));
    expect(screen).toHavePathname("/saved");
  });

  test("opens a version with many fake listings", async () => {
    await openState("many");
    expect((await screen.findAllByText(/^Fake listing \d+$/)).length).toBeGreaterThan(1);
    expect(screen.getByText("Developer preview: many")).toBeTruthy();
  });
});

describe("with a server address", () => {
  beforeEach(() => {
    process.env.EXPO_PUBLIC_API_URL = "https://api.example.com";
    jest.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterAll(() => {
    delete process.env.EXPO_PUBLIC_API_URL;
  });

  test("a new phone with location off starts in London, with loading cards while the first listings are on their way", async () => {
    fetchSpy.mockImplementation(() => new Promise(() => {}));
    await renderRouter(appDir, { initialUrl: "/" });
    expect(await screen.findByText("Finding sidequests near London…")).toBeTruthy();
    expect(screen.getByLabelText("Change town, now London")).toBeTruthy();
    expect(listingCalls()).toHaveLength(1);
  });

  test("with no network and nothing kept, says so, and Try again asks the server again", async () => {
    await renderRouter(appDir, { initialUrl: "/" });
    expect(await screen.findByRole("header", { name: "We couldn’t load what’s on" })).toBeTruthy();

    const reply = {
      listings: sampleListings(),
      fetchedAt: "2026-12-18T18:00:00+00:00",
      sources: { skiddle: "ok", viator: "ok" },
    };
    fetchSpy.mockImplementation(async () => ({ ok: true, status: 200, json: async () => reply }) as Response);
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("header", { name: "What’s on tonight" })).toBeTruthy();
    expect(screen.queryByRole("header", { name: "We couldn’t load what’s on" })).toBeNull();
    expect(listingCalls()).toHaveLength(2);
  });
});
