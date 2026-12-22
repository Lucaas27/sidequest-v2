import { defaultPhoneState, type Listing, pickTown, sampleListings, toUkDateTime } from "@app/shared";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { fireEvent, renderRouter, screen, within } from "expo-router/testing-library";
import { Linking, StyleSheet } from "react-native";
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
  // Sample data: the map filters what it already has and goes nowhere.
  expect(fetchSpy).not.toHaveBeenCalled();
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

// Who supplies the map, and the site each name opens.
const credits = [
  ["OpenFreeMap", "https://openfreemap.org"],
  ["OpenMapTiles", "https://www.openmaptiles.org"],
  ["Data from OpenStreetMap", "https://www.openstreetmap.org/copyright"],
] as const;

async function expectCredits() {
  const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
  expect(screen.getAllByRole("link")).toHaveLength(credits.length);
  for (const [name, url] of credits) {
    await fireEvent.press(screen.getByRole("link", { name }));
    expect(openURL).toHaveBeenLastCalledWith(url);
  }
}

test("the map credit shows above the card, and each name opens its site", async () => {
  await openMap();
  await expectCredits();
});

test("a credit site that cannot be opened is only a warning", async () => {
  const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
  jest.spyOn(Linking, "openURL").mockRejectedValue(new Error("no browser"));
  await openMap();
  await fireEvent.press(screen.getByRole("link", { name: "OpenFreeMap" }));
  expect(warn).toHaveBeenCalledWith("Could not open the map credit.", expect.any(Error));
});

test("the credit sits 4 above the card, and the buttons move up when it wraps", async () => {
  await openMap();
  await move("north");
  const bottomOf = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style).bottom;
  const measured = (id: string, height: number) =>
    fireEvent(screen.getByTestId(id), "layout", { nativeEvent: { layout: { x: 0, y: 0, width: 300, height } } });
  await measured("map-sheet", 200);
  await measured("map-credit", 24);
  expect(bottomOf("map-credit-place")).toBe(204);
  expect(bottomOf("map-search")).toBe(232);
  expect(bottomOf("map-locate")).toBe(234);
  await measured("map-credit", 104);
  expect(bottomOf("map-credit-place")).toBe(204);
  expect(bottomOf("map-search")).toBe(312);
  expect(bottomOf("map-locate")).toBe(314);
});

describe("with a server address", () => {
  // On right now, so the Today chip shows it whatever the real clock says.
  const onNow = (l: Listing, extra: Partial<Listing> = {}): Listing => ({
    ...l,
    start: toUkDateTime(new Date(Date.now() - 3_600_000)),
    end: toUkDateTime(new Date(Date.now() + 2 * 3_600_000)),
    dateConfirmed: true,
    recurring: null,
    ...extra,
  });
  const leedsTonight = sampleListings()
    .filter((l) => l.id === "lds-cellar-room-jazz" || l.id === "lds-ghosts-lantern-walk")
    .map((l) => onNow(l));
  const reply = (listings: Listing[]) => ({
    listings,
    fetchedAt: "2026-12-21T18:00:00+00:00",
    sources: { skiddle: "ok", viator: "ok" },
  });
  // The town's own ask is for 25 km. Any other ask is an area search, answered with one listing right at its centre.
  const answers = (area: (lat: number, lng: number) => Promise<unknown>) =>
    fetchSpy.mockImplementation(async (input) => {
      const url = new URL(String(input));
      const body =
        url.searchParams.get("km") === "25"
          ? reply(leedsTonight)
          : await area(Number(url.searchParams.get("lat")), Number(url.searchParams.get("lng")));
      return { ok: true, status: 200, json: async () => body } as Response;
    });
  const quarry = (lat: number, lng: number) =>
    reply([
      onNow(sampleListings()[0] as Listing, {
        id: "skiddle-quarry-night",
        title: "Night swim at the old quarry",
        area: "Quarry Hill",
        priceGBP: 12,
        priceFrom: false,
        lat,
        lng,
      }),
    ]);

  beforeEach(() => {
    process.env.EXPO_PUBLIC_API_URL = "https://api.example.com";
    jest.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterAll(() => {
    delete process.env.EXPO_PUBLIC_API_URL;
  });

  async function openServerMap() {
    // With a server, a phone that has not picked a town starts in London, so these tests pick Leeds.
    await AsyncStorage.setItem(PHONE_STATE_KEY, JSON.stringify(pickTown(defaultPhoneState(), "leeds")));
    await renderRouter(appDir, { initialUrl: "/map" });
    await screen.findByText("2 sidequests in this area");
  }

  test("after moving the map, Search this area asks the server for that spot and shows its pins", async () => {
    answers(async (lat, lng) => quarry(lat, lng));
    await openServerMap();
    await move("east");
    await move("east");
    await fireEvent.press(screen.getByRole("button", { name: "Search this area" }));
    expect(await screen.findByText("1 sidequest in this area")).toBeTruthy();
    expect(pins()).toEqual(["£12: Night swim at the old quarry"]);
    expect(screen.getByText("Quarry Hill")).toBeTruthy();
    // The view's centre, with half its diagonal (about 1.55 km on a 390 by 480 map).
    const asked = new URL(String(fetchSpy.mock.calls.at(-1)?.[0]));
    expect(asked.searchParams.get("km")).toBe("1.6");
    expect(Number(asked.searchParams.get("lng"))).toBeGreaterThan(-1.53);
    expect(screen.queryByRole("button", { name: "Search this area" })).toBeNull();
    // The new pin opens like any other.
    await fireEvent.press(screen.getByLabelText("£12: Night swim at the old quarry"));
    expect(await screen.findByRole("header", { name: "Night swim at the old quarry" })).toBeTruthy();
  });

  test("while the search is on its way, the button says so", async () => {
    answers(() => new Promise(() => {}));
    await openServerMap();
    await move("east");
    await fireEvent.press(screen.getByRole("button", { name: "Search this area" }));
    expect(await screen.findByRole("button", { name: "Searching…" })).toBeTruthy();
    expect(pins()).toHaveLength(2);
  });

  test("if the search fails, the map keeps its pins and says it could not search", async () => {
    answers(() => Promise.reject(new Error("network is off")));
    await openServerMap();
    await move("east");
    await fireEvent.press(screen.getByRole("button", { name: "Search this area" }));
    expect(await screen.findByText("Couldn’t search this area. Check your connection and try again.")).toBeTruthy();
    expect(pins().sort()).toEqual(["£14: Ghosts of Old Leeds lantern walk", "£8: Late jazz at the Cellar Room"]);
    expect(screen.getByText("2 sidequests in this area")).toBeTruthy();
    // It can be tried again.
    expect(screen.getByRole("button", { name: "Search this area" })).toBeTruthy();
  });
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
    await expectCredits();
  });

  test("opens the loading version", async () => {
    await openState("loading");
    expect(await screen.findByText("Searching this area…")).toBeTruthy();
    expect(screen.queryAllByTestId("map-pin")).toHaveLength(0);
    await expectCredits();
  });

  test("opens the error version, and Try again goes back to real data", async () => {
    await openState("error");
    expect(await screen.findByRole("header", { name: "The map couldn’t load results" })).toBeTruthy();
    expect(screen.getByText("Check your connection and try again.")).toBeTruthy();
    await expectCredits();
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("7 sidequests in this area")).toBeTruthy();
  });

  test("opens a version with fake listings", async () => {
    await openState("many");
    expect(screen.getAllByTestId("map-pin").length).toBeGreaterThan(1);
  });
});
