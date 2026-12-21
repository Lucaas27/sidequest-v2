import AsyncStorage from "@react-native-async-storage/async-storage";
import { fireEvent, renderRouter, screen, within } from "expo-router/testing-library";

// The whole main path, as a person would go through it, on the real app/ folder and root layout with the sample
// data (Leeds, Friday 18 December, 18:00). It mirrors maestro/walkthrough.yaml. It lives here, not in app/,
// because every file in app/ becomes a screen.
const appDir = "./app";

let fetchSpy: jest.SpyInstance;

beforeEach(async () => {
  jest.restoreAllMocks();
  await AsyncStorage.clear();
  fetchSpy = jest.spyOn(globalThis, "fetch").mockImplementation(() => Promise.reject(new Error("no network in tests")));
});

const option = (name: string) => screen.getByRole("button", { name: new RegExp(`^${name}`) });

test("quiz, open the first match, save it, find it on Saved, then Map and Profile, all without going online", async () => {
  await renderRouter(appDir, { initialUrl: "/" });
  expect(await screen.findByRole("header", { name: "What’s on tonight" })).toBeTruthy();

  // The quiz: three questions, then Show matches.
  await fireEvent.press(screen.getByRole("button", { name: "Help me choose" }));
  expect(await screen.findByText("Question 1 of 3")).toBeTruthy();
  await fireEvent.press(option("An evening"));
  await fireEvent.press(screen.getByRole("button", { name: "Next" }));
  expect(await screen.findByText("Question 2 of 3")).toBeTruthy();
  await fireEvent.press(option("Chilled"));
  await fireEvent.press(screen.getByRole("button", { name: "Next" }));
  expect(await screen.findByText("Question 3 of 3")).toBeTruthy();
  await fireEvent.press(option("Any budget"));
  await fireEvent.press(screen.getByRole("button", { name: "Show matches" }));

  // Back on Explore with the matches; open the first card.
  expect(await screen.findByText("Friday 18 December · 2 sidequests near you")).toBeTruthy();
  const results = screen.getByTestId("explore-results");
  const firstCard = within(results).getAllByTestId("listing-card-open")[0];
  const title = "Late opening: winter print fair";
  expect(within(firstCard).getByText(title)).toBeTruthy();
  await fireEvent.press(firstCard);

  // Details: tap the heart.
  expect(await screen.findByRole("header", { name: title })).toBeTruthy();
  expect(screen).toHavePathname("/listing/lds-winter-print-fair");
  await fireEvent.press(screen.getByTestId("details-save"));
  expect(screen.getByTestId("details-save").props.accessibilityState).toMatchObject({ selected: true });
  await fireEvent.press(screen.getByRole("button", { name: "Back" }));

  // Saved shows it.
  await fireEvent.press(await screen.findByTestId("tab-saved"));
  expect(await screen.findByText("1 saved · we’ll remind you before each one starts")).toBeTruthy();
  expect(within(screen.getByTestId("saved-card")).getByText(title)).toBeTruthy();

  // Map: after a move, Search this area appears.
  await fireEvent.press(screen.getByTestId("tab-map"));
  expect(await screen.findByTestId("map")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Search this area" })).toBeNull();
  await fireEvent(screen.getByTestId("map"), "accessibilityAction", { nativeEvent: { actionName: "east" } });
  expect(await screen.findByRole("button", { name: "Search this area" })).toBeTruthy();

  // Profile.
  await fireEvent.press(screen.getByTestId("tab-profile"));
  expect(await screen.findByRole("header", { name: "Make Sidequest yours" })).toBeTruthy();

  expect(fetchSpy).not.toHaveBeenCalled();
}, 60_000);
