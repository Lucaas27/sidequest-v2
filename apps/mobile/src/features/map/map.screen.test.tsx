import { defaultPhoneState } from "@app/shared";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { fireEvent, renderRouter, screen, within } from "expo-router/testing-library";
import { PHONE_STATE_KEY } from "../../store/phone-state";

// The real app/ folder, so the Map tab is tested inside the real tabs and root layout with the sample data.
const appDir = "./app";

let fetchSpy: jest.SpyInstance;

beforeEach(async () => {
  jest.restoreAllMocks();
  await AsyncStorage.clear();
  fetchSpy = jest.spyOn(globalThis, "fetch").mockImplementation(() => Promise.reject(new Error("no network in tests")));
});

async function openMap() {
  await renderRouter(appDir, { initialUrl: "/map" });
  await screen.findByText("7 sidequests in this area");
}

const pins = () => screen.getAllByTestId("map-pin").map((p) => p.props.accessibilityLabel as string);
const move = async (direction: "north" | "south" | "east" | "west") =>
  fireEvent(screen.getByTestId("map"), "accessibilityAction", { nativeEvent: { actionName: direction } });

test("shows a price pin for each of tonight's Leeds results, like Explore, without going online", async () => {
  await openMap();
  expect(pins().sort()).toEqual(
    [
      "£9: Ice rink in Millennium Square",
      "Free: Christmas Night Market and Live Folk",
      "Free: Late opening: winter print fair",
      "£30: Christmas cocktail masterclass",
      "£14: Ghosts of Old Leeds lantern walk",
      "£8: Late jazz at the Cellar Room",
      "£6: Friday night disco at Belgrave Music Hall",
    ].sort(),
  );
  expect(screen.getByText("Leeds city centre")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Today" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "List" })).toBeTruthy();
  // 'Search this area' only shows once the map has moved.
  expect(screen.queryByRole("button", { name: "Search this area" })).toBeNull();
  expect(fetchSpy).not.toHaveBeenCalled();
});

test("tapping a pin shows its card, and tapping the card opens the details", async () => {
  await openMap();
  const lantern = screen.getByLabelText("£14: Ghosts of Old Leeds lantern walk");
  await fireEvent.press(lantern);
  expect(screen.getByLabelText("£14: Ghosts of Old Leeds lantern walk").props.accessibilityState).toMatchObject({
    selected: true,
  });
  const card = within(screen.getByTestId("map-card"));
  expect(card.getByText("Ghosts of Old Leeds lantern walk")).toBeTruthy();
  expect(card.getByText("Today, 19:30")).toBeTruthy();
  expect(card.getByText("£14")).toBeTruthy();
  expect(card.getByText("Adults only")).toBeTruthy();
  await fireEvent.press(card.getByText("Ghosts of Old Leeds lantern walk"));
  expect(await screen.findByRole("header", { name: "Ghosts of Old Leeds lantern walk" })).toBeTruthy();
  expect(screen).toHavePathname("/listing/lds-ghosts-lantern-walk");
});

test("tapping the pin that is already chosen opens the details too", async () => {
  await openMap();
  await fireEvent.press(screen.getByLabelText("£8: Late jazz at the Cellar Room"));
  await fireEvent.press(screen.getByLabelText("£8: Late jazz at the Cellar Room"));
  expect(screen).toHavePathname("/listing/lds-cellar-room-jazz");
});

test("moving the map and tapping Search this area counts only what is in view", async () => {
  await openMap();
  await move("north");
  await fireEvent.press(screen.getByRole("button", { name: "Search this area" }));
  expect(screen.getByText("3 sidequests in this area")).toBeTruthy();
  expect(pins().sort()).toEqual(
    [
      "£9: Ice rink in Millennium Square",
      "Free: Late opening: winter print fair",
      "£6: Friday night disco at Belgrave Music Hall",
    ].sort(),
  );
  expect(screen.queryByRole("button", { name: "Search this area" })).toBeNull();
});

test("an area with nothing in it says so, and Search a wider area brings the town back", async () => {
  await openMap();
  await move("east");
  await move("east");
  await fireEvent.press(screen.getByRole("button", { name: "Search this area" }));
  expect(screen.getByRole("header", { name: "Nothing in this area" })).toBeTruthy();
  expect(screen.getByText("Zoom out or move the map, then search again.")).toBeTruthy();
  expect(screen.queryAllByTestId("map-pin")).toHaveLength(0);
  await fireEvent.press(screen.getByRole("button", { name: "Search a wider area" }));
  expect(screen.getByText("7 sidequests in this area")).toBeTruthy();
  expect(screen.getByText("Leeds city centre")).toBeTruthy();
});

test("uses the same day and filters as Explore", async () => {
  const weekend = {
    ...defaultPhoneState(),
    filters: { ...defaultPhoneState().filters, day: "weekend", budget: "free" },
  };
  await AsyncStorage.setItem(PHONE_STATE_KEY, JSON.stringify(weekend));
  await renderRouter(appDir, { initialUrl: "/map" });
  expect(await screen.findByRole("button", { name: "This weekend" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Free" })).toBeTruthy();
  for (const label of pins()) expect(label).toMatch(/^Free: /);
  expect(screen.getByText(`${pins().length} sidequests in this area`)).toBeTruthy();
});

test("List goes back to Explore", async () => {
  await openMap();
  await fireEvent.press(screen.getByRole("button", { name: "List" }));
  expect(await screen.findByRole("header", { name: "What’s on tonight" })).toBeTruthy();
});

describe("developer screen", () => {
  async function openState(name: string) {
    await renderRouter(appDir, { initialUrl: "/dev" });
    await fireEvent.press(screen.getByText(`Map: ${name}`));
    expect(screen).toHavePathname("/map");
  }

  afterEach(async () => {
    // Back to real data, so one test's preview does not leak into the next.
    await renderRouter(appDir, { initialUrl: "/dev" });
    await fireEvent.press(screen.getByText("Map: real data"));
  });

  test("opens the empty version", async () => {
    await openState("empty");
    expect(await screen.findByRole("header", { name: "Nothing in this area" })).toBeTruthy();
    expect(screen.getByText("Developer preview: empty")).toBeTruthy();
  });

  test("opens the loading version", async () => {
    await openState("loading");
    expect(await screen.findByText("Searching this area…")).toBeTruthy();
    expect(screen.queryAllByTestId("map-pin")).toHaveLength(0);
  });

  test("opens the error version, and Try again goes back to real data", async () => {
    await openState("error");
    expect(await screen.findByRole("header", { name: "The map couldn’t load results" })).toBeTruthy();
    expect(screen.getByText("Check your connection and try again.")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("7 sidequests in this area")).toBeTruthy();
  });

  test("opens a version with fake listings", async () => {
    await openState("many");
    expect(screen.getAllByTestId("map-pin").length).toBeGreaterThan(1);
  });
});
