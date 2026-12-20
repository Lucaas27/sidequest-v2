import { sampleListings } from "@app/shared";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, renderRouter, screen, within } from "expo-router/testing-library";
import { PHONE_STATE_KEY } from "../../store/phone-state";

// The real app/ folder, so Explore is tested inside the real tabs and root layout with the sample data.
const appDir = "./app";

let fetchSpy: jest.SpyInstance;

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
  await fireEvent.press(screen.getByRole("button", { name: "Join free" }));
  expect(screen).toHavePathname("/profile");

  await openExplore();
  await fireEvent.press(screen.getByRole("button", { name: "Show on map" }));
  expect(screen).toHavePathname("/map");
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
