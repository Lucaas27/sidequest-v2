import {
  cameraForView,
  defaultPhoneState,
  type Listing,
  type MapCamera,
  mapPxPerKm,
  maxMapZoom,
  minMapZoom,
  pickTown,
  sampleListings,
  sampleNow,
  toUkDateTime,
  viewAround,
  zoomFor,
} from "@app/shared";
import { approxChosen, approxListings, approxSpot, groupListings, groupSpot } from "@app/shared/dev";
import { colors } from "@app/ui";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { render } from "@testing-library/react-native";
import { router } from "expo-router";
import { act, fireEvent, renderRouter, screen, waitFor, within } from "expo-router/testing-library";
import {
  AccessibilityInfo,
  AppState,
  type AppStateStatus,
  Dimensions,
  Linking,
  Platform,
  StyleSheet,
} from "react-native";
import { setScreenPreview } from "../../dev/screen-preview";
import { PHONE_STATE_KEY } from "../../store/phone-state";
import { mapCamera, mapStreets } from "../../test/maplibre.fake";
import { areaSize, pinTip } from "./groups.logic";
import { RoundPin } from "./map.screen";

// The real app/ folder, so the Map tab is tested inside the real tabs and root layout with the sample data.
const appDir = "./app";

let fetchSpy: jest.SpyInstance;
// What the phone's screen reader was asked to say.
let announce: jest.SpyInstance;

// Jest's stand-in window has a text size of 2. The usual size makes the groups those of a normal phone.
const usualWindow = { window: Dimensions.get("window"), screen: Dimensions.get("screen") };
afterEach(async () => act(async () => Dimensions.set(usualWindow)));

beforeEach(async () => {
  jest.restoreAllMocks();
  Dimensions.set({ ...usualWindow, window: { ...usualWindow.window, fontScale: 1 } });
  await AsyncStorage.clear();
  fetchSpy = jest.spyOn(globalThis, "fetch").mockImplementation(() => Promise.reject(new Error("no network in tests")));
  announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
  announce.mockClear();
});

async function openMap() {
  await renderRouter(appDir, { initialUrl: "/map" });
  await screen.findByText("7 sidequests in this area");
}

// The message over a map whose streets did not come.
const noMapTitle = { name: "The map can’t load" };
const noMapMessage = () => screen.queryByRole("header", noMapTitle);
const wait = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));

const pins = () => screen.getAllByTestId("map-pin").map((p) => p.props.accessibilityLabel as string);
const roundPins = () => screen.queryAllByTestId("map-round-pin");
const rounds = () => roundPins().map((p) => p.props.accessibilityLabel as string);
// How many sidequests the pins on the map stand for together. The numbers of the round pins count too.
const onMap = () =>
  screen.queryAllByTestId("map-pin").length + rounds().reduce((sum, label) => sum + Number.parseInt(label, 10), 0);
const move = async (name: "north" | "south" | "east" | "west" | "zoomIn" | "zoomOut") =>
  fireEvent(screen.getByTestId("map"), "accessibilityAction", { nativeEvent: { actionName: name } });

// The map comes to rest somewhere, moved by a person or by the app itself.
const settle = (camera: MapCamera, userInteraction: boolean) =>
  fireEvent(screen.getByTestId("maplibre-map"), "regionDidChange", {
    nativeEvent: { center: [camera.center.lng, camera.center.lat], zoom: camera.zoom, userInteraction },
  });
const measured = (id: string, height: number) =>
  fireEvent(screen.getByTestId(id), "layout", { nativeEvent: { layout: { x: 0, y: 0, width: 390, height } } });
// Where each marker stands, by its id.
const markers = () =>
  screen.getAllByTestId("maplibre-marker").map((m) => ({
    id: m.props.id as string,
    anchor: m.props.anchor as string,
    lngLat: m.props.lngLat as [number, number],
    onTop: StyleSheet.flatten(m.props.style).zIndex === 2,
  }));
const searchButton = () => screen.queryByRole("button", { name: "Search this area" });
const lastMove = () => mapCamera.moves.at(-1);

const leeds = { lat: 53.7997, lng: -1.5492 };
const usualZoom = zoomFor(mapPxPerKm, leeds.lat);
// Where the map's camera is when the town's centre is in the middle of the uncovered part.
const onTown = (bars: { top?: number; bottom?: number } = {}) =>
  cameraForView(leeds, usualZoom, { width: 390, height: 480, top: 0, bottom: 0, ...bars });
// The map comes to rest one step further in, where every sample sidequest has its own pin.
const zoomCloser = () => settle({ ...onTown(), zoom: usualZoom + 1 }, false);
const movedTo = ({ center, zoom }: MapCamera) => ({
  center: [expect.closeTo(center.lng, 9), expect.closeTo(center.lat, 9)],
  zoom: expect.closeTo(zoom, 9),
});

test("shows a price pin for each of tonight's Leeds results, like Explore, without going online", async () => {
  await openMap();
  // The jazz and the lantern walk would cover each other, so they share a round pin until the map is closer.
  expect(pins()).toHaveLength(5);
  expect(rounds()).toEqual(["2 sidequests close together"]);
  await zoomCloser();
  expect(rounds()).toEqual([]);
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
  await zoomCloser();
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
  await zoomCloser();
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

test("opens on the town centre at the usual zoom, and can zoom from 50 km around to single buildings", async () => {
  await openMap();
  expect(lastMove()).toBeUndefined();
  const { initialViewState, minZoom, maxZoom } = screen.getByTestId("maplibre-camera").props;
  expect(initialViewState).toEqual(movedTo(onTown()));
  expect(minZoom).toBeCloseTo(minMapZoom(viewAround(leeds)), 9);
  expect(maxZoom).toBe(maxMapZoom);
});

test("a drag or a zoom by a person shows Search this area", async () => {
  await openMap();
  await settle({ center: { lat: 53.805, lng: -1.54 }, zoom: usualZoom }, true);
  expect(searchButton()).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Back to the town centre" }));
  expect(searchButton()).toBeNull();
  await settle({ ...onTown(), zoom: usualZoom + 1 }, true);
  expect(searchButton()).toBeTruthy();
});

test("a move by the app does not show Search this area", async () => {
  await openMap();
  // The end of the app's own move, a little rounded, and a move caused by a new size.
  await settle({ center: { lat: leeds.lat + 0.000001, lng: leeds.lng }, zoom: usualZoom + 0.0001 }, false);
  await settle({ center: { lat: 53.81, lng: -1.53 }, zoom: usualZoom }, false);
  expect(searchButton()).toBeNull();
});

test("a zoomed in search keeps only what is on screen there", async () => {
  await openMap();
  const jazz = sampleListings().find((l) => l.id === "lds-cellar-room-jazz") as Listing;
  await settle({ center: { lat: jazz.lat, lng: jazz.lng }, zoom: 17 }, true);
  await fireEvent.press(screen.getByRole("button", { name: "Search this area" }));
  expect(pins()).toContain("£8: Late jazz at the Cellar Room");
  expect(pins().length).toBeLessThan(7);
});

test("the map stays aimed at the town while the bars are measured, until a person moves it", async () => {
  await openMap();
  await measured("map-sheet", 200);
  expect(lastMove()).toEqual({ how: "jumpTo", to: movedTo(onTown({ bottom: 200 })) });
  await measured("map-sheet", 120);
  expect(lastMove()).toEqual({ how: "jumpTo", to: movedTo(onTown({ bottom: 120 })) });
  expect(searchButton()).toBeNull();

  await settle({ center: { lat: 53.805, lng: -1.54 }, zoom: 14 }, true);
  mapCamera.reset();
  await measured("map-sheet", 240);
  await fireEvent.press(screen.getByRole("button", { name: "Search this area" }));
  await measured("map-sheet", 180);
  expect(mapCamera.moves).toEqual([]);
});

test("the round button goes back to the town centre and the usual zoom", async () => {
  await openMap();
  await measured("map-sheet", 200);
  await settle({ center: { lat: 53.9, lng: -1.2 }, zoom: 10 }, true);
  await fireEvent.press(screen.getByRole("button", { name: "Search this area" }));
  await fireEvent.press(screen.getByRole("button", { name: "Back to the town centre" }));
  expect(lastMove()).toEqual({ how: "easeTo", to: movedTo(onTown({ bottom: 200 })) });
  expect(screen.getByText("7 sidequests in this area")).toBeTruthy();
  expect(searchButton()).toBeNull();
});

test("the move actions go half the uncovered view and count as moves by a person", async () => {
  await openMap();
  await move("north");
  // Half of 480 points at 200 points per km is 1.2 km, and a degree of latitude is 111.2 km.
  const [lng, lat] = lastMove()?.to.center ?? [];
  expect(lat).toBeCloseTo(leeds.lat + 1.2 / 111.2, 6);
  expect(lng).toBeCloseTo(leeds.lng, 9);
  expect(lastMove()?.to.zoom).toBeCloseTo(usualZoom, 9);
  expect(searchButton()).toBeTruthy();
  mapCamera.reset();
  await measured("map-sheet", 200);
  expect(mapCamera.moves).toEqual([]);
});

test("the map offers a screen reader four moves, Zoom in and Zoom out", async () => {
  await openMap();
  expect(screen.getByTestId("map").props.accessibilityActions).toEqual([
    { name: "north", label: "Move map north" },
    { name: "south", label: "Move map south" },
    { name: "east", label: "Move map east" },
    { name: "west", label: "Move map west" },
    { name: "zoomIn", label: "Zoom in" },
    { name: "zoomOut", label: "Zoom out" },
  ]);
});

test("the zoom actions change the zoom by 1 around the middle of the uncovered part, as moves by a person", async () => {
  await openMap();
  await measured("map-sheet", 200);
  const zoomedBy = (by: number) =>
    movedTo(cameraForView(leeds, usualZoom + by, { width: 390, height: 480, top: 0, bottom: 200 }));
  await move("zoomIn");
  expect(lastMove()).toEqual({ how: "jumpTo", to: zoomedBy(1) });
  expect(searchButton()).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Search this area" }));
  expect(pins().length).toBeLessThan(7);
  expect(searchButton()).toBeNull();
  await move("zoomOut");
  await move("zoomOut");
  expect(lastMove()).toEqual({ how: "jumpTo", to: zoomedBy(-1) });
  expect(searchButton()).toBeTruthy();
});

test.each([
  ["zoomIn", maxMapZoom, "Can’t zoom in any further. Leeds city centre"],
  ["zoomOut", minMapZoom(viewAround(leeds)), "Can’t zoom out any further. Leeds city centre"],
] as const)("%s stops at the limit and says so", async (name, limit, words) => {
  await openMap();
  for (let i = 0; i < 8; i++) await move(name);
  expect(lastMove()?.to.zoom).toBeCloseTo(limit, 9);
  expect(announce).toHaveBeenLastCalledWith(words);

  // Asking again at the limit moves nothing, so there is nothing new to search either.
  await fireEvent.press(screen.getByRole("button", { name: "Search this area" }));
  mapCamera.reset();
  await move(name);
  expect(mapCamera.moves).toEqual([]);
  expect(searchButton()).toBeNull();
});

test("each move and zoom by a screen reader says what happened and where the map now is", async () => {
  await openMap();
  await move("zoomIn");
  expect(announce).toHaveBeenLastCalledWith("Zoomed in. Leeds city centre");
  await move("zoomOut");
  expect(announce).toHaveBeenLastCalledWith("Zoomed out. Leeds city centre");
  await move("north");
  expect(announce).toHaveBeenLastCalledWith("Moved north. Leeds city centre");
  // Two half screens is past the city centre, so the name is the new place's, not the one just left.
  await move("north");
  const [, words] = /^Moved north\. (.+)$/.exec(announce.mock.lastCall?.[0] ?? "") ?? [];
  expect(words).toBeTruthy();
  expect(words).not.toBe("Leeds city centre");
  expect(screen.getByText(words as string)).toBeTruthy();
  expect(announce).toHaveBeenCalledTimes(4);

  // A drag or the round button is not one of these actions, so nothing is said over the person.
  await settle({ center: { lat: 53.805, lng: -1.54 }, zoom: usualZoom }, true);
  await fireEvent.press(screen.getByRole("button", { name: "Back to the town centre" }));
  expect(announce).toHaveBeenCalledTimes(4);
});

test("each pin stands on its listing's place, and the chosen one is on top", async () => {
  await openMap();
  await zoomCloser();
  const heights = () =>
    Object.fromEntries(
      screen
        .getAllByTestId("maplibre-marker")
        .map((m) => [m.props.id as string, StyleSheet.flatten(m.props.style).zIndex as number]),
    );
  const onTop = () => {
    const all = heights();
    const top = Math.max(...Object.values(all));
    return Object.keys(all).filter((id) => all[id] === top);
  };
  for (const marker of screen.getAllByTestId("maplibre-marker")) {
    const listing = sampleListings().find((l) => l.id === marker.props.id);
    expect(marker.props.lngLat).toEqual([listing?.lng, listing?.lat]);
  }
  expect(onTop()).toHaveLength(1);
  await fireEvent.press(screen.getByLabelText("£8: Late jazz at the Cellar Room"));
  expect(onTop()).toEqual(["lds-cellar-room-jazz"]);
  await fireEvent.press(screen.getByLabelText("£14: Ghosts of Old Leeds lantern walk"));
  expect(onTop()).toEqual(["lds-ghosts-lantern-walk"]);
});

test("a pin's tap area is at least 44 by 44", async () => {
  await openMap();
  for (const pin of screen.getAllByTestId("map-pin")) {
    const { minWidth, minHeight } = StyleSheet.flatten(pin.props.style);
    expect(minWidth).toBeGreaterThanOrEqual(44);
    expect(minHeight).toBeGreaterThanOrEqual(44);
  }
});

// Where the point of a pin's tip is, measured from the bottom middle of the pin's tap area, and how the tip looks.
function tipOf(pin: ReturnType<typeof screen.getByTestId>) {
  const tip = StyleSheet.flatten(within(pin).getByTestId("map-pin-tip").props.style);
  const pill = StyleSheet.flatten(within(pin).getByTestId("map-pin-pill").props.style);
  const tap = StyleSheet.flatten(pin.props.style);
  // The tip is placed from the inside of the pill's edge, and turned around its own middle.
  const middle = tap.paddingBottom + pill.borderWidth + tip.bottom + tip.height / 2;
  return {
    tip,
    pill,
    tap,
    point: { x: tip.marginLeft + tip.width / 2, y: middle - Math.hypot(tip.width, tip.height) / 2 },
  };
}

test("every price pin has a tip in its own colour, whose point is the bottom middle of the pin", async () => {
  await openMap();
  await zoomCloser();
  const all = screen.getAllByTestId("map-pin");
  expect(all).toHaveLength(7);
  for (const pin of all) {
    const chosen = pin.props.accessibilityState.selected === true;
    const { tip, pill, tap, point } = tipOf(pin);
    expect(point.x).toBeCloseTo(0, 9);
    expect(point.y).toBeCloseTo(0, 9);
    expect(tip).toMatchObject({ position: "absolute", left: "50%", transform: [{ rotate: "45deg" }] });
    expect(tip.width).toBe(tip.height);
    // The pill's lower edge is a tip's height above the point.
    expect(tap).toMatchObject({ paddingBottom: pinTip, justifyContent: "flex-end" });
    const [fill, edge] = chosen ? [colors.primary, colors.primary] : [colors.card, colors.line];
    expect(pill).toMatchObject({ backgroundColor: fill, borderColor: edge });
    expect(tip).toMatchObject({ backgroundColor: fill, borderColor: edge, borderRightWidth: 1, borderBottomWidth: 1 });
    // The turned square's other two sides are inside the pill, so they have no line.
    expect(tip.borderWidth ?? tip.borderTopWidth ?? tip.borderLeftWidth).toBeUndefined();
  }
  expect(all.filter((pin) => pin.props.accessibilityState.selected)).toHaveLength(1);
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

describe("when the streets do not arrive", () => {
  // The clock starts when the Map tab opens, and opening it already takes a little time, so each test starts the 10
  // seconds itself by coming back to the app.
  let listeners: Set<(state: AppStateStatus) => void>;
  beforeEach(() => {
    mapStreets.arrived = false;
    listeners = new Set();
    jest.spyOn(AppState, "addEventListener").mockImplementation((_type, listener) => {
      listeners.add(listener as (state: AppStateStatus) => void);
      return { remove: () => listeners.delete(listener as (state: AppStateStatus) => void) } as never;
    });
  });
  const phoneSays = (state: AppStateStatus) =>
    act(async () => {
      for (const tell of [...listeners]) tell(state);
    });
  async function openWaitingMap() {
    await openMap();
    await phoneSays("active");
  }

  test("the message comes after 10 seconds, not 9, with the count and the card still there", async () => {
    await openWaitingMap();
    await wait(9000);
    expect(noMapMessage()).toBeNull();
    expect(onMap()).toBe(7);
    await wait(1000);
    expect(noMapMessage()).toBeTruthy();
    expect(screen.getByText("7 sidequests in this area")).toBeTruthy();
    expect(screen.getByTestId("map-card")).toBeTruthy();
    expect(screen.queryAllByTestId("map-pin", { includeHiddenElements: true })).toHaveLength(0);
  });

  test("the clock starts by itself when the Map tab opens", async () => {
    await openMap();
    await wait(10_000);
    expect(noMapMessage()).toBeTruthy();
  });

  test("once streets have arrived there is no message, however long the wait or if the connection drops", async () => {
    await openWaitingMap();
    await wait(5000);
    mapStreets.arrived = true;
    await wait(1000);
    mapStreets.arrived = false;
    await wait(60_000);
    await phoneSays("background");
    await phoneSays("active");
    await wait(60_000);
    expect(noMapMessage()).toBeNull();
    expect(onMap()).toBe(7);
  });

  test("streets that arrive late take the message away and bring the pins back", async () => {
    await openWaitingMap();
    await wait(15_000);
    expect(noMapMessage()).toBeTruthy();
    mapStreets.arrived = true;
    await wait(1000);
    expect(noMapMessage()).toBeNull();
    expect(onMap()).toBe(7);
    await wait(60_000);
    expect(noMapMessage()).toBeNull();
  });

  test("Try again makes a new map where the person was looking, keeps the card, and waits another 10 seconds", async () => {
    await openWaitingMap();
    await zoomCloser();
    await fireEvent.press(screen.getByLabelText("£8: Late jazz at the Cellar Room"));
    const place: MapCamera = { center: { lat: 53.805, lng: -1.54 }, zoom: 15 };
    await settle(place, true);
    await wait(10_000);
    const old = screen.getByTestId("maplibre-map", { includeHiddenElements: true });

    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(noMapMessage()).toBeNull();
    expect(screen.getByTestId("maplibre-map")).not.toBe(old);
    expect(screen.getByTestId("maplibre-camera").props.initialViewState).toEqual(movedTo(place));
    expect(within(screen.getByTestId("map-card")).getByText("Late jazz at the Cellar Room")).toBeTruthy();
    // The person's move still counts as one, and trying again adds none.
    expect(searchButton()).toBeTruthy();
    await wait(9000);
    expect(noMapMessage()).toBeNull();
    await wait(1000);
    expect(noMapMessage()).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    mapStreets.arrived = true;
    await wait(20_000);
    expect(noMapMessage()).toBeNull();
    expect(onMap()).toBe(7);
  });

  test("Try again does not count as a move by the person", async () => {
    await openWaitingMap();
    await wait(10_000);
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(searchButton()).toBeNull();
    // The map still follows the town while the bars change height.
    await measured("map-sheet", 200);
    expect(lastMove()).toEqual({ how: "jumpTo", to: movedTo(onTown({ bottom: 200 })) });
  });

  test("time on another tab does not count, and coming back starts the 10 seconds again", async () => {
    await openWaitingMap();
    await wait(6000);
    await act(async () => router.navigate("/"));
    await wait(60_000);
    await act(async () => router.navigate("/map"));
    expect(noMapMessage()).toBeNull();
    await wait(9000);
    expect(noMapMessage()).toBeNull();
    await wait(1000);
    expect(noMapMessage()).toBeTruthy();
  });

  test("time with the app in the background does not count, and coming back starts the 10 seconds again", async () => {
    await openWaitingMap();
    await wait(6000);
    await phoneSays("background");
    await wait(60_000);
    expect(noMapMessage()).toBeNull();
    await phoneSays("active");
    await wait(9000);
    expect(noMapMessage()).toBeNull();
    await wait(1000);
    expect(noMapMessage()).toBeTruthy();
  });

  test("an iPhone's screen reader is told once that the map can’t load", async () => {
    await openWaitingMap();
    await wait(9000);
    expect(announce).not.toHaveBeenCalled();
    await wait(30_000);
    expect(announce.mock.calls).toEqual([["The map can’t load"]]);
  });

  test("an Android phone reads the message by itself, so nothing more is said", async () => {
    jest.replaceProperty(Platform, "OS", "android");
    await openWaitingMap();
    await wait(10_000);
    expect(noMapMessage()).toBeTruthy();
    expect(announce).not.toHaveBeenCalled();
  });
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

  test("a search after zooming asks for the middle of the uncovered part and the distance to its corners", async () => {
    answers(async (lat, lng) => quarry(lat, lng));
    await openServerMap();
    await measured("map-sheet", 200);
    // Zoomed out twice from the usual zoom: a quarter of the scale, so 390 by 280 points reach 4.8 km.
    const middle = { lat: 53.9, lng: -1.2 };
    const frame = { width: 390, height: 480, top: 0, bottom: 200 };
    await settle(cameraForView(middle, zoomFor(mapPxPerKm / 4, middle.lat), frame), true);
    await fireEvent.press(screen.getByRole("button", { name: "Search this area" }));
    expect(await screen.findByText("1 sidequest in this area")).toBeTruthy();
    const asked = new URL(String(fetchSpy.mock.calls.at(-1)?.[0])).searchParams;
    expect(Number(asked.get("lat"))).toBeCloseTo(middle.lat, 3);
    expect(Number(asked.get("lng"))).toBeCloseTo(middle.lng, 3);
    expect(asked.get("km")).toBe("4.9");
  });

  test("a search after the zoom actions asks for a wider or a smaller area around the same middle", async () => {
    answers(async (lat, lng) => quarry(lat, lng));
    await openServerMap();
    await measured("map-sheet", 200);
    const search = async () => {
      await fireEvent.press(screen.getByRole("button", { name: "Search this area" }));
      await waitFor(() => expect(searchButton()).toBeNull());
      const asked = new URL(String(fetchSpy.mock.calls.at(-1)?.[0])).searchParams;
      expect(Number(asked.get("lat"))).toBeCloseTo(leeds.lat, 3);
      expect(Number(asked.get("lng"))).toBeCloseTo(leeds.lng, 3);
      return asked.get("km");
    };
    // 390 by 280 points reach 1.2 km at the usual zoom, and twice as far with each zoom out.
    await move("zoomOut");
    await move("zoomOut");
    expect(await search()).toBe("4.9");
    await move("zoomIn");
    expect(await search()).toBe("2.5");
  });

  test("moving the map while a search is on its way leaves Search this area on show", async () => {
    let answer: (body: unknown) => void = () => {};
    answers(
      () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
    );
    await openServerMap();
    await move("east");
    await fireEvent.press(screen.getByRole("button", { name: "Search this area" }));
    await settle({ center: { lat: 53.9, lng: -1.2 }, zoom: 13 }, true);
    answer(quarry(leeds.lat, leeds.lng + 0.015));
    expect(await screen.findByText("1 sidequest in this area")).toBeTruthy();
    expect(searchButton()).toBeTruthy();
  });

  test("while the search is on its way, the button says so", async () => {
    answers(() => new Promise(() => {}));
    await openServerMap();
    await move("east");
    await fireEvent.press(screen.getByRole("button", { name: "Search this area" }));
    expect(await screen.findByRole("button", { name: "Searching…" })).toBeTruthy();
    expect(onMap()).toBe(2);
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

  const townAsks = () => fetchSpy.mock.calls.filter(([url]) => String(url).includes("km=25")).length;

  test("when the sidequests fail too, today's error shows, and its Try again starts both again", async () => {
    mapStreets.arrived = false;
    await AsyncStorage.setItem(PHONE_STATE_KEY, JSON.stringify(pickTown(defaultPhoneState(), "leeds")));
    await renderRouter(appDir, { initialUrl: "/map" });
    const error = { name: "The map couldn’t load results" };
    await screen.findByRole("header", error);
    await wait(20_000);
    expect(screen.getByRole("header", error)).toBeTruthy();
    expect(noMapMessage()).toBeNull();
    // The message is not on screen, so it is not said either.
    expect(announce).not.toHaveBeenCalled();

    const old = screen.getByTestId("maplibre-map");
    answers(async (lat, lng) => quarry(lat, lng));
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("2 sidequests in this area")).toBeTruthy();
    expect(screen.getByTestId("maplibre-map")).not.toBe(old);
    expect(noMapMessage()).toBeNull();
    await wait(10_000);
    expect(noMapMessage()).toBeTruthy();
  });

  test("Try again asks for the sidequests again only when they failed", async () => {
    mapStreets.arrived = false;
    answers(async (lat, lng) => quarry(lat, lng));
    await openServerMap();
    await wait(10_000);
    const before = townAsks();
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    await wait(1000);
    expect(noMapMessage()).toBeNull();
    expect(townAsks()).toBe(before);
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
    expect(pins().length).toBeGreaterThan(1);
    // Also with text of the usual size, as on most phones.
    expect(rounds().length).toBeGreaterThan(0);
    expect(screen.getByText(`${onMap()} sidequests in this area`)).toBeTruthy();
  });

  test("opens the version without a map: the message, the count, the card and two buttons", async () => {
    await openState("no map");
    expect(await screen.findByRole("header", noMapTitle)).toBeTruthy();
    expect(screen.getByText("Check your connection. You can still see what’s on in the list.")).toBeTruthy();
    expect(screen.getByTestId("map-no-map").props.accessibilityLiveRegion).toBe("polite");
    expect(screen.getByText(/^\d+ sidequests in this area$/)).toBeTruthy();
    expect(screen.getByTestId("map-card")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "See the list" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "List" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Back to the town centre" })).toBeNull();
    expect(screen.queryAllByTestId("map-pin", { includeHiddenElements: true })).toHaveLength(0);
    // The search box and filters stay.
    expect(screen.getByRole("button", { name: /, change filters$/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Today" })).toBeTruthy();
    await expectCredits();
  });

  test("without a map, the streets stay in place but out of reach, and a move does not offer a search", async () => {
    await openState("no map");
    await screen.findByRole("header", noMapTitle);
    for (const id of ["map", "maplibre-map"]) {
      expect(screen.queryByTestId(id)).toBeNull();
      expect(screen.getByTestId(id, { includeHiddenElements: true })).toBeTruthy();
    }
    // The end of a drag that began before the message came.
    await act(async () => {
      screen.getByTestId("maplibre-map", { includeHiddenElements: true }).props.onRegionDidChange({
        nativeEvent: { center: [-1.54, 53.805], zoom: usualZoom, userInteraction: true },
      });
    });
    expect(searchButton()).toBeNull();
  });

  test("without a map, the message sits between the filters and the credit", async () => {
    await openState("no map");
    await screen.findByRole("header", noMapTitle);
    await measured("map-sheet", 250);
    await measured("map-credit", 24);
    expect(StyleSheet.flatten(screen.getByTestId("map-no-map").props.style)).toMatchObject({ paddingBottom: 282 });
  });

  test("without a map, the icon is left out on a short screen", async () => {
    const crossedMap = "M4 3l16 18";
    const { window, screen: phone } = { window: Dimensions.get("window"), screen: Dimensions.get("screen") };
    await openState("no map");
    await screen.findByRole("header", noMapTitle);
    expect(JSON.stringify(screen.toJSON())).toContain(crossedMap);
    try {
      await act(async () => Dimensions.set({ window: { ...window, width: 375, height: 667 }, screen: phone }));
      expect(screen.getByRole("header", noMapTitle)).toBeTruthy();
      expect(JSON.stringify(screen.toJSON())).not.toContain(crossedMap);
    } finally {
      await act(async () => Dimensions.set({ window, screen: phone }));
    }
  });

  test("without a map, tapping the card opens the details", async () => {
    await openState("no map");
    await screen.findByRole("header", noMapTitle);
    const title = within(screen.getByTestId("map-card")).getByText(/^Fake listing \d+$/);
    await fireEvent.press(title);
    expect(screen).toHavePathname(`/listing/${title.props.children.toLowerCase().replaceAll(" ", "-")}`);
  });

  test("without a map, See the list opens Explore", async () => {
    await openState("no map");
    await fireEvent.press(await screen.findByRole("button", { name: "See the list" }));
    expect(screen).toHavePathname("/");
  });

  test("without a map, Try again goes back to the map and its 7 sample sidequests", async () => {
    await openState("no map");
    await fireEvent.press(await screen.findByRole("button", { name: "Try again" }));
    expect(await screen.findByText("7 sidequests in this area")).toBeTruthy();
    expect(screen.queryByRole("header", noMapTitle)).toBeNull();
    expect(screen.getByTestId("map")).toBeTruthy();
    expect(onMap()).toBe(7);
  });

  test("without a map and with nothing in the area, the sheet says 0 sidequests and keeps both buttons", async () => {
    await act(async () => setScreenPreview({ name: "no map", kind: "listings", listings: [], noMap: true }));
    await renderRouter(appDir, { initialUrl: "/map" });
    expect(await screen.findByText("0 sidequests in this area")).toBeTruthy();
    expect(screen.getByRole("header", noMapTitle)).toBeTruthy();
    expect(screen.queryByRole("header", { name: "Nothing in this area" })).toBeNull();
    expect(screen.queryByTestId("map-card")).toBeNull();
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "See the list" })).toBeTruthy();
  });

  test("the error version does not say that the map can’t load", async () => {
    await openState("error");
    expect(await screen.findByRole("header", { name: "The map couldn’t load results" })).toBeTruthy();
    expect(screen.queryByRole("header", noMapTitle)).toBeNull();
    expect(screen.getByRole("button", { name: "Back to the town centre" })).toBeTruthy();
  });

  test("only the Map has a version without a map", async () => {
    await renderRouter(appDir, { initialUrl: "/dev" });
    expect(screen.getByText("Map: no map")).toBeTruthy();
    expect(screen.queryByText("Explore: no map")).toBeNull();
  });

  describe("the list for several sidequests at one spot", () => {
    const title = "3 sidequests in this spot";
    const members = ["Free: Vinyl and mince pies", "£8: Late jazz at the Cellar Room", "£5: Open decks night"];
    const roundPin = () => screen.queryByLabelText("3 sidequests close together");
    const chosenRounds = () => roundPins().filter((p) => p.props.accessibilityState.selected === true);
    const chosen = () =>
      screen.getAllByTestId("map-pin").filter((p) => p.props.accessibilityState.selected === true).length;
    const openGroup = async () => {
      await openState("group");
      await screen.findByText(title);
    };
    // The usual card is back, and no round pin is chosen any more.
    const expectClosed = () => {
      expect(screen.queryByText(title)).toBeNull();
      expect(chosenRounds()).toHaveLength(0);
      expect(screen.getByText(/^\d+ sidequests in this area$/)).toBeTruthy();
    };

    test("shows each title, time, venue and price in the order of the results, in place of the card", async () => {
      await openGroup();
      expect(screen.getAllByTestId("map-spot-row").map((row) => row.props.accessibilityLabel)).toEqual([
        "Vinyl and mince pies, Today, 18:30 · The Cellar Room, Free",
        "Late jazz at the Cellar Room, Today, 21:00 · The Cellar Room, £8",
        "Open decks night, Today, 22:30 · The Cellar Room, £5",
      ]);
      expect(screen.getByText("Today, 21:00 · The Cellar Room")).toBeTruthy();
      expect(screen.queryByTestId("map-card")).toBeNull();
      expect(screen.queryByText(/in this area$/)).toBeNull();
      expect(screen.queryByRole("button", { name: "List" })).toBeNull();
      for (const row of screen.getAllByTestId("map-spot-row")) {
        expect(StyleSheet.flatten(row.props.style).minHeight).toBeGreaterThanOrEqual(60);
      }
      await expectCredits();
    });

    test("the spot is one chosen round pin, centred and on top, and the other pins stay", async () => {
      await openGroup();
      expect(chosenRounds()).toEqual([roundPin()]);
      for (const member of members) expect(pins()).not.toContain(member);
      expect(pins().length).toBeGreaterThan(3);
      expect(chosen()).toBe(0);
      const spot = groupListings(sampleNow, leeds).find((l) => l.id === groupSpot[0]) as Listing;
      const top = markers().filter((m) => m.onTop);
      expect(top).toMatchObject([{ anchor: "center", lngLat: [spot.lng, spot.lat] }]);
      expect(markers().filter((m) => m.anchor === "bottom")).toHaveLength(pins().length);
      // Its list is already open, so it is a picture and not a button.
      expect(roundPin()?.props.accessibilityRole).toBe("image");
      expect(onMap()).toBe(9);
    });

    test("tapping a row opens that sidequest's details", async () => {
      await openGroup();
      await fireEvent.press(screen.getByText("Late jazz at the Cellar Room"));
      expect(await screen.findByRole("header", { name: "Late jazz at the Cellar Room" })).toBeTruthy();
      expect(screen).toHavePathname("/listing/group-jazz");
    });

    test("Close brings back the pin that was chosen before, with its card", async () => {
      await openState("group");
      const other = pins()[0] as string;
      const otherTitle = other.slice(other.indexOf(": ") + 2);
      await fireEvent.press(screen.getByLabelText(other));
      expectClosed();
      const listings = groupListings(sampleNow, leeds);
      await act(async () => setScreenPreview({ name: "group", kind: "listings", listings, openSpot: groupSpot }));
      expect(screen.getByText(title)).toBeTruthy();
      expect(chosen()).toBe(0);
      await fireEvent.press(screen.getByRole("button", { name: "Close" }));
      expectClosed();
      expect(roundPin()?.props).toMatchObject({ accessibilityRole: "button" });
      expect(screen.getByLabelText(other).props.accessibilityState).toMatchObject({ selected: true });
      expect(within(screen.getByTestId("map-card")).getByText(otherTitle)).toBeTruthy();
    });

    test("after Close, the developer screen opens it again", async () => {
      await openGroup();
      await fireEvent.press(screen.getByRole("button", { name: "Close" }));
      expectClosed();
      await act(async () => router.push("/dev"));
      await fireEvent.press(screen.getByText("Map: group"));
      expect(await screen.findByText(title)).toBeTruthy();
    });

    test("tapping a price pin closes the list and shows that pin's card, even the one chosen before", async () => {
      await openGroup();
      const other = pins()[0] as string;
      await fireEvent.press(screen.getByLabelText(other));
      expectClosed();
      expect(screen.getByLabelText(other).props.accessibilityState).toMatchObject({ selected: true });
      const listings = groupListings(sampleNow, leeds);
      await act(async () => setScreenPreview({ name: "group", kind: "listings", listings, openSpot: groupSpot }));
      await fireEvent.press(screen.getByLabelText(other));
      expectClosed();
      expect(screen).toHavePathname("/map");
    });

    test("the round button closes the list", async () => {
      await openGroup();
      await fireEvent.press(screen.getByRole("button", { name: "Back to the town centre" }));
      expectClosed();
    });

    test("a new search closes the list", async () => {
      await openGroup();
      await settle({ ...onTown(), zoom: usualZoom - 1 }, true);
      expect(screen.getByText(title)).toBeTruthy();
      await fireEvent.press(screen.getByRole("button", { name: "Search this area" }));
      expectClosed();
    });

    test("there is no list when the filters leave fewer than two", async () => {
      const kept = JSON.stringify({
        ...defaultPhoneState(),
        filters: { ...defaultPhoneState().filters, budget: "free" },
      });
      await AsyncStorage.setItem(PHONE_STATE_KEY, kept);
      await openState("group");
      expect(await screen.findByText("2 sidequests in this area")).toBeTruthy();
      expect(screen.queryByText(/in this spot$/)).toBeNull();
      expect(screen.getByTestId("map-card")).toBeTruthy();
      expect(screen.queryByLabelText(/close together$/)).toBeNull();
    });

    test("a list closed by another day stays closed when Today is chosen again", async () => {
      await openGroup();
      await act(async () => router.navigate("/"));
      await fireEvent.press(await screen.findByRole("button", { name: "Tomorrow" }));
      await act(async () => router.navigate("/map"));
      expect(await screen.findByRole("header", { name: "Nothing in this area" })).toBeTruthy();
      await act(async () => router.navigate("/"));
      await fireEvent.press(screen.getByRole("button", { name: "Today" }));
      await act(async () => router.navigate("/map"));
      expect(await screen.findByTestId("map-card")).toBeTruthy();
      expectClosed();
    });

    test("a new town closes the list", async () => {
      await openGroup();
      await act(async () => router.navigate("/"));
      await fireEvent.press(await screen.findByLabelText("Change town, now Leeds"));
      await fireEvent.press(within(screen.getByTestId("sheet")).getByRole("button", { name: "Manchester" }));
      await act(async () => router.navigate("/map"));
      expect(await screen.findByTestId("map-card")).toBeTruthy();
      expectClosed();
    });

    test("without a map there is no list, only the usual card", async () => {
      const listings = groupListings(sampleNow, leeds);
      const preview = { name: "no map", kind: "listings", listings, noMap: true, openSpot: groupSpot } as const;
      await act(async () => setScreenPreview(preview));
      await renderRouter(appDir, { initialUrl: "/map" });
      expect(await screen.findByRole("header", noMapTitle)).toBeTruthy();
      expect(screen.queryByText(title)).toBeNull();
      expect(screen.getByTestId("map-card")).toBeTruthy();
    });

    test("a long list takes at most 40% of the screen and scrolls", async () => {
      await openGroup();
      const { height } = Dimensions.get("window");
      const list = screen.getByTestId("map-spot-list");
      expect(StyleSheet.flatten(list.props.style).maxHeight).toBeCloseTo(0.4 * height, 0);
      expect(within(list).getAllByTestId("map-spot-row")).toHaveLength(3);
      expect(within(list).queryByRole("button", { name: "Close" })).toBeNull();
    });

    test("an iPhone's screen reader is told the title once when the list opens", async () => {
      await openGroup();
      const said = () => announce.mock.calls.filter(([words]) => words === title);
      expect(said()).toHaveLength(1);
      await measured("map-sheet", 300);
      expect(said()).toHaveLength(1);
    });

    test("an Android phone reads the title by itself", async () => {
      jest.replaceProperty(Platform, "OS", "android");
      await openGroup();
      expect(announce).not.toHaveBeenCalledWith(title);
      const live = screen.getAllByText(title)[0]?.parent;
      expect(live?.props.accessibilityLiveRegion).toBe("polite");
    });

    test("only the Map has it", async () => {
      await renderRouter(appDir, { initialUrl: "/dev" });
      expect(screen.getByText("Map: group")).toBeTruthy();
      expect(screen.queryByText("Explore: group")).toBeNull();
    });
  });

  describe("approximate places", () => {
    const sentence = "Approximate place. The meeting point is on the booking page.";
    const tour = "From £16: Silent disco walking tour, approximate place";
    const listings = approxListings(sampleNow, leeds);
    const approximate = listings.filter((l) => l.approxPlace);
    const card = () => within(screen.getByTestId("map-card"));
    const show = async (extra: { noMap?: true; openSpot?: string[]; selected?: string }) => {
      await act(async () => setScreenPreview({ name: "approx", kind: "listings", listings, ...extra }));
      await renderRouter(appDir, { initialUrl: "/map" });
    };

    test("opens with the silent disco tour chosen, and its card says that the place is approximate", async () => {
      await openState("approx");
      expect(await screen.findByText("Developer preview: approx")).toBeTruthy();
      expect(screen.getByLabelText(tour).props.accessibilityState).toMatchObject({ selected: true });
      expect(card().getByText("Silent disco walking tour")).toBeTruthy();
      expect(card().getByText("about 0.4 km")).toBeTruthy();
      expect(card().getByText(sentence)).toBeTruthy();
      // The card has no name of its own, so a screen reader reads all its words.
      expect(screen.getByTestId("map-card").props.accessibilityLabel).toBeUndefined();
    });

    test("choosing the state again brings the tour back, also after another pin or another state", async () => {
      await openState("approx");
      const again = async (name: string) => {
        await act(async () => router.push("/dev"));
        await fireEvent.press(screen.getByText(`Map: ${name}`));
      };
      await fireEvent.press(screen.getByLabelText("£6: Rooftop disco"));
      expect(card().getByText("Rooftop disco")).toBeTruthy();
      await again("approx");
      expect(card().getByText("Silent disco walking tour")).toBeTruthy();
      await again("many");
      expect(card().getByText(/^Fake listing \d+$/)).toBeTruthy();
      await again("approx");
      expect(card().getByText("Silent disco walking tour")).toBeTruthy();
    });

    test("the card and pin of an exact place say nothing extra", async () => {
      await openState("approx");
      await fireEvent.press(screen.getByLabelText("£6: Rooftop disco"));
      expect(card().getByText("Rooftop disco")).toBeTruthy();
      expect(card().queryByText(/approximate/i)).toBeNull();
    });

    test("only the pins of approximate places say so, and round pins say nothing about it", async () => {
      await openState("approx");
      const alone = approximate.filter((l) => !approxSpot.includes(l.id)).map((l) => l.title);
      const said = pins().filter((label) => label.endsWith(", approximate place"));
      expect(said.map((label) => label.replace(/^.*?: |, approximate place$/g, "")).sort()).toEqual(alone.sort());
      expect(pins().filter((label) => /approximate/i.test(label))).toHaveLength(alone.length);
      expect(rounds()).toEqual(["2 sidequests close together"]);
    });

    const food = "From £12: Street food walk, approximate place";
    const byId = (id: string) => listings.find((l) => l.id === id) as Listing;
    const marker = (id: string) => markers().find((m) => m.id === id);
    const looksOf = (label: string) => {
      const pin = screen.getByLabelText(label);
      return {
        tap: StyleSheet.flatten(pin.props.style),
        pill: StyleSheet.flatten(within(pin).getByTestId("map-pin-pill").props.style),
        words: StyleSheet.flatten(within(pin).getByText(label.split(":")[0] as string).props.style),
        tips: within(pin).queryAllByTestId("map-pin-tip").length,
      };
    };
    const dashed = {
      borderStyle: "dashed",
      borderWidth: 2,
      borderColor: colors.textSecondary,
      backgroundColor: colors.card,
    };
    const solid = { borderWidth: 1, borderColor: colors.primary, backgroundColor: colors.primary, minHeight: 40 };

    test("approximate pins are centred on their spot with a marker id of their own, and exact ones stand on it", async () => {
      await openState("approx");
      const pills = markers().filter((m) => !/^(round|under|area):/.test(m.id));
      expect(pills).toHaveLength(6);
      for (const { id, anchor, lngLat } of pills) {
        const listing = byId(id.replace(/^approx:/, ""));
        expect(id.startsWith("approx:")).toBe(listing.approxPlace === true);
        expect(anchor).toBe(listing.approxPlace ? "center" : "bottom");
        expect(lngLat).toEqual([listing.lng, listing.lat]);
      }
      expect(marker("approx:approx-disco")?.onTop).toBe(true);
      expect(marker("approx:approx-food")?.onTop).toBe(false);
    });

    test("an approximate pin is dashed, or solid when chosen, and never has a tip", async () => {
      await openState("approx");
      expect(looksOf(food)).toMatchObject({ pill: dashed, words: { color: colors.text }, tips: 0 });
      expect(looksOf(tour)).toMatchObject({ pill: solid, words: { color: colors.onPrimary }, tips: 0 });
      expect(looksOf(tour).pill.borderStyle ?? "solid").toBe("solid");
      for (const label of [food, tour]) {
        // The pill is in the middle of the part that takes taps, so its middle is on the spot.
        const { tap } = looksOf(label);
        expect(tap).toMatchObject({ minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" });
        expect(tap.paddingBottom ?? 0).toBe(0);
      }
      for (const label of pins().filter((l) => !l.endsWith(", approximate place"))) {
        expect(looksOf(label).tips).toBe(1);
        expect(looksOf(label).pill.borderStyle ?? "solid").toBe("solid");
      }
    });

    test("a free approximate pin keeps its green words, until it is chosen", async () => {
      const free = { ...byId("approx-food"), priceGBP: 0, priceFrom: false };
      const label = "Free: Street food walk, approximate place";
      await act(async () =>
        setScreenPreview({
          name: "approx",
          kind: "listings",
          listings: [byId("approx-disco"), free],
          selected: approxChosen,
        }),
      );
      await renderRouter(appDir, { initialUrl: "/map" });
      await screen.findByTestId("map-card");
      expect(looksOf(label)).toMatchObject({ pill: dashed, words: { color: colors.secondary } });
      await fireEvent.press(screen.getByLabelText(label));
      expect(looksOf(label)).toMatchObject({ pill: solid, words: { color: colors.onPrimary } });
    });

    test("tapping an approximate pin chooses it, and tapping it again opens its details", async () => {
      await openState("approx");
      await fireEvent.press(screen.getByLabelText(food));
      expect(card().getByText("Street food walk")).toBeTruthy();
      expect(looksOf(food).pill).toMatchObject(solid);
      expect(looksOf(tour).pill).toMatchObject(dashed);
      expect(marker("approx:approx-food")?.onTop).toBe(true);
      expect(marker("approx:approx-disco")?.onTop).toBe(false);
      await fireEvent.press(screen.getByLabelText(food));
      expect(screen).toHavePathname("/listing/approx-food");
    });

    test("an approximate pin close to others joins their round pin, which counts it", async () => {
      // The quiz night is moved to 400 metres east of the tour.
      const disco = byId("approx-disco");
      const quiz = {
        ...byId("approx-quiz"),
        lat: disco.lat,
        lng: disco.lng + 0.4 / (111.2 * Math.cos((leeds.lat * Math.PI) / 180)),
      };
      const few = [disco, quiz, byId("approx-roof")];
      await act(async () =>
        setScreenPreview({ name: "approx", kind: "listings", listings: few, selected: "approx-roof" }),
      );
      await renderRouter(appDir, { initialUrl: "/map" });
      await screen.findByTestId("map-card");
      expect(pins()).toEqual(expect.arrayContaining([tour, "£18: Quiz night"]));
      expect(rounds()).toEqual([]);
      await settle({ ...onTown(), zoom: usualZoom - 0.5 }, true);
      expect(pins()).toEqual(["£6: Rooftop disco"]);
      expect(rounds()).toEqual(["2 sidequests close together"]);
      expect(onMap()).toBe(3);
    });

    test("the round pin of an address with both kinds opens a list with both, at every zoom", async () => {
      await openState("approx");
      const place = byId("approx-legends");
      for (const zoom of [usualZoom, 16, maxMapZoom]) {
        await settle({ center: place, zoom }, true);
        await fireEvent.press(screen.getByLabelText("2 sidequests close together"));
        const rows = screen.getAllByTestId("map-spot-row").map((row) => row.props.accessibilityLabel as string);
        expect(rows).toHaveLength(2);
        expect(rows.filter((row) => row.endsWith(", approximate place"))).toEqual([
          expect.stringMatching(/^City legends tour,/),
        ]);
        await fireEvent.press(screen.getByRole("button", { name: "Close" }));
      }
    });

    test("what a chosen approximate pin hides hangs from its lower edge, and an exact one's from its point", async () => {
      await show({ selected: "approx-legends" });
      await screen.findByTestId("map-card");
      const { lng, lat } = byId("approx-legends");
      const hanging = () => screen.getByRole("button", { name: "1 more sidequest here" });
      const space = () => StyleSheet.flatten(hanging().parent?.props.style).paddingTop;
      expect(marker("approx:approx-legends")).toMatchObject({ anchor: "center", lngLat: [lng, lat], onTop: true });
      expect(marker("under:approx-choir")).toMatchObject({ anchor: "top", lngLat: [lng, lat], onTop: false });
      expect(within(hanging()).getByText("+1")).toBeTruthy();
      expect(space()).toBe(20);

      // Zooming can't part them, so a tap opens the list with the chosen one in it.
      await fireEvent.press(hanging());
      expect(screen.getByText("2 sidequests in this spot")).toBeTruthy();

      await act(async () => setScreenPreview({ name: "approx", kind: "listings", listings, selected: "approx-choir" }));
      expect(marker("approx-choir")).toMatchObject({ anchor: "bottom", onTop: true });
      expect(marker("under:approx-legends")).toMatchObject({ anchor: "top", onTop: false });
      expect(space()).toBe(0);
    });

    // The circle is hidden from screen readers, so it is only found when asked for.
    const circles = () => screen.queryAllByTestId("map-area", { includeHiddenElements: true });
    const areas = () => markers().filter((m) => m.id.startsWith("area:"));

    test("a dashed circle with a light fill lies under the pins around the chosen approximate place", async () => {
      await openState("approx");
      const disco = byId("approx-disco");
      expect(areas()).toEqual([
        { id: "area:approx-disco", anchor: "center", lngLat: [disco.lng, disco.lat], onTop: false },
      ]);
      const levels = screen
        .getAllByTestId("maplibre-marker")
        .map((m) => [m.props.id as string, StyleSheet.flatten(m.props.style).zIndex as number] as const);
      for (const [id, level] of levels) {
        expect([id, level]).toEqual([id, id === "area:approx-disco" ? 0 : id === "approx:approx-disco" ? 2 : 1]);
      }
      const [circle, ...others] = circles();
      expect(others).toEqual([]);
      const edge = StyleSheet.flatten(circle?.props.style);
      expect(edge).toMatchObject({
        width: 128,
        height: 128,
        borderWidth: 2,
        borderStyle: "dashed",
        borderColor: colors.primary,
      });
      // Only the fill is see-through, not the edge.
      expect(edge.opacity).toBeUndefined();
      expect(edge.backgroundColor).toBeUndefined();
      const [fill] = circle?.children ?? [];
      expect(typeof fill === "object" && StyleSheet.flatten(fill.props.style)).toMatchObject({
        backgroundColor: colors.primary,
        opacity: 0.14,
      });
      // A screen reader does not find it.
      expect(screen.queryByTestId("map-area")).toBeNull();
    });

    test("the circle moves to another approximate place, and goes when an exact one is chosen", async () => {
      await openState("approx");
      await fireEvent.press(screen.getByLabelText(food));
      expect(areas().map((m) => m.id)).toEqual(["area:approx-food"]);
      await fireEvent.press(screen.getByLabelText("£6: Rooftop disco"));
      expect(circles()).toEqual([]);
      expect(areas()).toEqual([]);
    });

    test("the circle goes while a list is open, and comes back when it closes", async () => {
      await openState("approx");
      await fireEvent.press(screen.getByLabelText("2 sidequests close together"));
      expect(screen.getByText("2 sidequests in this spot")).toBeTruthy();
      expect(circles()).toEqual([]);
      await fireEvent.press(screen.getByRole("button", { name: "Close" }));
      expect(areas().map((m) => m.id)).toEqual(["area:approx-disco"]);
      expect(circles()).toHaveLength(1);
    });

    test("a chosen exact pin has no circle", async () => {
      await show({ selected: "approx-roof" });
      await screen.findByTestId("map-card");
      expect(card().getByText("Rooftop disco")).toBeTruthy();
      expect(circles()).toEqual([]);
    });

    test("there is no circle when the streets can’t load", async () => {
      await show({ noMap: true, selected: approxChosen });
      expect(await screen.findByRole("header", noMapTitle)).toBeTruthy();
      expect(circles()).toEqual([]);
    });

    test("the circle keeps its size and place at every zoom, and is larger only with large text", async () => {
      await openState("approx");
      const width = () => StyleSheet.flatten(circles()[0]?.props.style).width;
      const { lng, lat } = byId("approx-disco");
      for (const zoom of [usualZoom - 2, usualZoom + 1, maxMapZoom]) {
        await settle({ center: { lat, lng }, zoom }, true);
        expect(width()).toBe(128);
        expect(areas()).toMatchObject([{ lngLat: [lng, lat] }]);
      }
      await act(async () => Dimensions.set({ ...usualWindow, window: { ...usualWindow.window, fontScale: 3 } }));
      expect(width()).toBe(areaSize("From £16", 3));
      expect(width()).toBeGreaterThan(128);
    });

    test("in the list for a spot, only the approximate row says so", async () => {
      await show({ openSpot: approxSpot, selected: approxChosen });
      expect(await screen.findByText("2 sidequests in this spot")).toBeTruthy();
      const rows = screen.getAllByTestId("map-spot-row");
      expect(rows).toHaveLength(2);
      for (const row of rows) {
        const title = approximate.find((l) => within(row).queryByText(l.title));
        const label = row.props.accessibilityLabel as string;
        expect(within(row).queryAllByText("Approximate place")).toHaveLength(title ? 1 : 0);
        expect(label.endsWith(", approximate place")).toBe(title !== undefined);
        expect(/approximate/i.test(label)).toBe(title !== undefined);
      }
      expect(screen.getAllByText("Approximate place")).toHaveLength(1);
      // Close brings back the tour that the preview chose.
      await fireEvent.press(screen.getByRole("button", { name: "Close" }));
      expect(card().getByText(sentence)).toBeTruthy();
    });

    test("tapping the round pin at that spot opens the list", async () => {
      await openState("approx");
      await fireEvent.press(screen.getByLabelText("2 sidequests close together"));
      expect(await screen.findByText("2 sidequests in this spot")).toBeTruthy();
    });

    test("without a map, the card still says it", async () => {
      await show({ noMap: true, selected: approxChosen });
      expect(await screen.findByRole("header", noMapTitle)).toBeTruthy();
      expect(card().getByText("Silent disco walking tour")).toBeTruthy();
      expect(card().getByText(sentence)).toBeTruthy();
    });

    test("only the Map has it", async () => {
      await renderRouter(appDir, { initialUrl: "/dev" });
      expect(screen.getByText("Map: approx")).toBeTruthy();
      expect(screen.queryByText("Explore: approx")).toBeNull();
    });
  });
});

describe("round pins", () => {
  afterEach(async () => act(async () => setScreenPreview(null)));

  const sample = (id: string) => sampleListings().find((l) => l.id === id) as Listing;
  const group = groupListings(sampleNow, leeds);
  const [spotListing] = group.filter((l) => l.id === groupSpot[0]) as [Listing];
  // The first of the results, so it is the chosen pin.
  const print = group.find((l) => l.id === "group-print") as Listing;
  const vinyl = "Free: Vinyl and mince pies";
  // One of the group's listings, moved to a number of metres east and north of the shared spot.
  const near = (id: string, east: number, north: number): Listing => ({
    ...(group.find((l) => l.id === id) as Listing),
    lat: spotListing.lat + north / 111_200,
    lng: spotListing.lng + east / (111_200 * Math.cos((leeds.lat * Math.PI) / 180)),
  });
  async function openWith(listings: Listing[], openSpot?: string[]) {
    await act(async () => setScreenPreview({ name: "group", kind: "listings", listings, openSpot }));
    await renderRouter(appDir, { initialUrl: "/map" });
    await screen.findByTestId("map-sheet");
  }
  const tapRound = (label: string) => fireEvent.press(screen.getByRole("button", { name: label }));
  const rows = () => screen.queryAllByTestId("map-spot-row").map((r) => r.props.accessibilityLabel.split(",")[0]);

  test("pins that would cover each other are one round pin with their number, between them", async () => {
    await openMap();
    const jazz = sample("lds-cellar-room-jazz");
    const walk = sample("lds-ghosts-lantern-walk");
    const [pin, ...others] = roundPins();
    expect(others).toEqual([]);
    expect(within(pin as NonNullable<typeof pin>).getByText("2")).toBeTruthy();
    expect(pin?.props).toMatchObject({
      accessibilityRole: "button",
      accessibilityLabel: "2 sidequests close together",
      accessibilityState: { selected: false },
    });
    const [marker, ...more] = markers().filter((m) => m.anchor !== "bottom");
    expect(more).toEqual([]);
    expect(marker).toMatchObject({ anchor: "center", onTop: false });
    expect(marker?.lngLat[0]).toBeCloseTo((jazz.lng + walk.lng) / 2, 9);
    expect(marker?.lngLat[1]).toBeCloseTo((jazz.lat + walk.lat) / 2, 9);
    expect(sampleListings().map((l) => l.id)).not.toContain(marker?.id);
  });

  test("tapping one glides in to the middle of its sidequests, where they have their own pins", async () => {
    await openMap();
    await measured("map-sheet", 200);
    const jazz = sample("lds-cellar-room-jazz");
    const walk = sample("lds-ghosts-lantern-walk");
    await tapRound("2 sidequests close together");
    const middle = { lat: (jazz.lat + walk.lat) / 2, lng: (jazz.lng + walk.lng) / 2 };
    const frame = { width: 390, height: 480, top: 0, bottom: 200 };
    expect(lastMove()).toEqual({ how: "easeTo", to: movedTo(cameraForView(middle, usualZoom + 1, frame)) });
    expect(rounds()).toEqual([]);
    expect(pins()).toEqual(
      expect.arrayContaining(["£8: Late jazz at the Cellar Room", "£14: Ghosts of Old Leeds lantern walk"]),
    );
    expect(screen.queryByTestId("map-spot-list")).toBeNull();
    // It counts as one move by the person, and is said like the zoom action.
    expect(announce.mock.calls).toEqual([["Zoomed in. Leeds city centre"]]);
    await fireEvent.press(screen.getByRole("button", { name: "Search this area" }));
    expect(searchButton()).toBeNull();
  });

  test("dragging the map leaves the groups as they are, also right after a tap has just separated them", async () => {
    await openMap();
    const before = markers();
    await settle({ center: { lat: 53.81, lng: -1.53 }, zoom: usualZoom }, true);
    await settle({ center: { lat: 53.79, lng: -1.56 }, zoom: usualZoom }, true);
    expect(markers()).toEqual(before);

    // 20 metres apart: the tap goes just as far as they need, and the phone's own rounding must not undo it.
    await openWith([print, spotListing, near("group-jazz", 20, 0)]);
    await tapRound("2 sidequests close together");
    expect(pins()).toHaveLength(3);
    const apart = markers();
    const zoom = lastMove()?.to.zoom as number;
    await settle({ center: { lat: spotListing.lat + 0.0003, lng: spotListing.lng }, zoom: zoom - 0.001 }, true);
    expect(markers()).toEqual(apart);
  });

  test("the count and Search this area take in every sidequest of a group", async () => {
    await openMap();
    expect(screen.getByText("7 sidequests in this area")).toBeTruthy();
    expect(onMap()).toBe(7);
    // A part of the town, with the group in it.
    await settle({ center: { lat: 53.7935, lng: -1.5325 }, zoom: usualZoom }, true);
    await fireEvent.press(screen.getByRole("button", { name: "Search this area" }));
    const count = onMap();
    expect(rounds()).toEqual(["2 sidequests close together"]);
    expect(screen.getByText(`${count} sidequests in this area`)).toBeTruthy();
    expect(count).toBeLessThan(7);
    await zoomCloser();
    expect(pins()).toEqual(
      expect.arrayContaining(["£8: Late jazz at the Cellar Room", "£14: Ghosts of Old Leeds lantern walk"]),
    );
  });

  test("a sidequest that the filters leave out is not in a round pin either", async () => {
    const filters = { ...defaultPhoneState().filters, budget: "free" };
    await AsyncStorage.setItem(PHONE_STATE_KEY, JSON.stringify({ ...defaultPhoneState(), filters }));
    // Only one of the three at the shared spot is free.
    await openWith(group);
    expect(screen.getByText("2 sidequests in this area")).toBeTruthy();
    expect(pins()).toEqual([vinyl, "Free: Carols in the arcade"]);
    expect(rounds()).toEqual([]);
  });

  test("the chosen pin stays alone and on top, and what it hides hangs under it and zooms apart", async () => {
    await openWith(group);
    const place = [print.lng, print.lat];
    expect(markers().filter((m) => m.onTop)).toEqual([
      { id: "group-print", anchor: "bottom", lngLat: place, onTop: true },
    ]);
    const [under] = markers().filter((m) => m.anchor === "top");
    expect(under).toMatchObject({ lngLat: place, onTop: false });
    expect(screen.getByText("+1")).toBeTruthy();
    await tapRound("1 more sidequest here");
    expect(lastMove()?.how).toBe("easeTo");
    expect(pins()).toEqual(expect.arrayContaining(["£7: Print fair", "£4: Poems by the fire"]));
    expect(screen.getByLabelText("£7: Print fair").props.accessibilityState).toMatchObject({ selected: true });
    expect(within(screen.getByTestId("map-card")).getByText("Print fair")).toBeTruthy();
  });

  test("what the chosen pin hides at its own spot opens the list, with the chosen one in it", async () => {
    await openWith(group.filter((l) => l.id !== "group-print"));
    expect(screen.getByLabelText(vinyl).props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByText("+2")).toBeTruthy();
    mapCamera.reset();
    await tapRound("2 more sidequests here");
    expect(rows()).toEqual(["Vinyl and mince pies", "Late jazz at the Cellar Room", "Open decks night"]);
    expect(mapCamera.moves).toEqual([]);
    expect(searchButton()).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Close" }));
    expect(screen.getByLabelText(vinyl).props.accessibilityState).toMatchObject({ selected: true });
  });

  test("a pin chosen at the same address as others has its tip there, and the others hang from its point", async () => {
    await openWith(group.filter((l) => l.id !== "group-print"));
    const place = [spotListing.lng, spotListing.lat];
    for (const zoom of [usualZoom, 16, maxMapZoom]) {
      await settle({ center: spotListing, zoom }, true);
      expect(markers().filter((m) => m.onTop)).toMatchObject([{ id: "group-vinyl", anchor: "bottom", lngLat: place }]);
      expect(tipOf(screen.getByLabelText(vinyl)).tip.backgroundColor).toBe(colors.primary);
      expect(markers().filter((m) => m.anchor === "top")).toMatchObject([{ lngLat: place, onTop: false }]);
      const under = screen.getByRole("button", { name: "2 more sidequests here" });
      expect(within(under).getByText("+2")).toBeTruthy();
      expect(StyleSheet.flatten(under.parent?.props.style)).toMatchObject({ paddingTop: 0 });
      expect(within(under).queryByTestId("map-pin-tip")).toBeNull();
    }
  });

  test.each([usualZoom, 16, maxMapZoom])("a group at one spot opens the list at zoom %d", async (zoom) => {
    await openWith(group);
    await settle({ center: spotListing, zoom }, true);
    mapCamera.reset();
    await tapRound("3 sidequests close together");
    expect(screen.getByText("3 sidequests in this spot")).toBeTruthy();
    expect(rows()).toEqual(["Vinyl and mince pies", "Late jazz at the Cellar Room", "Open decks night"]);
    expect(mapCamera.moves).toEqual([]);
  });

  describe("keeping the opened spot in sight", () => {
    const title = "3 sidequests in this spot";
    const several = "3 sidequests close together";
    const count = "9 sidequests in this area";
    // The usual card and the credit, then the taller list.
    const [card, list, credit] = [150, 220, 24];
    // The spot in the middle of what the sheet, the credit and the buttons (48 tall) leave clear.
    const inSight = (zoom: number, sheet = list) =>
      cameraForView(spotListing, zoom, { width: 390, height: 480, top: 0, bottom: sheet + 4 + credit + 4 + 48 });
    async function openMeasured() {
      await openWith(group);
      await measured("map-credit", credit);
      await measured("map-sheet", card);
    }
    async function openList(pin = several) {
      mapCamera.reset();
      await tapRound(pin);
      await measured("map-sheet", list);
      expect(screen.getByText(title)).toBeTruthy();
    }

    // Without the list the clear part ends 250 from the top, and with it 180. The round pin reaches 22 below its spot.
    // From behind the buttons it glides as soon as the list opens, which is far enough for the taller list too.
    test.each([
      ["behind the taller list", 215, list],
      ["already behind the buttons", 300, card],
    ])("a spot low on the map, %s, glides up without offering a search", async (_where, y, sheet) => {
      await openMeasured();
      // The person has moved and searched, at a zoom of their own.
      const low = cameraForView(spotListing, 14.5, { width: 390, height: 480, top: 2 * (y - 240), bottom: 0 });
      await settle(low, true);
      await fireEvent.press(screen.getByRole("button", { name: "Search this area" }));
      const searched = screen.getByText(/in this area$/).props.children;
      // The search left one of the three as the chosen pin, with the other two under it.
      await openList("2 more sidequests here");
      expect(mapCamera.moves).toEqual([{ how: "easeTo", to: movedTo(inSight(14.5, sheet)) }]);
      expect(searchButton()).toBeNull();

      // The end of the glide. Closing the list leaves the map there, with the same count.
      await settle(inSight(14.5, sheet), false);
      mapCamera.reset();
      await fireEvent.press(screen.getByRole("button", { name: "Close" }));
      await measured("map-sheet", card);
      expect(mapCamera.moves).toEqual([]);
      expect(searchButton()).toBeNull();
      expect(screen.getByText(searched)).toBeTruthy();
    });

    test("the map stays still when the spot is already in clear view", async () => {
      await openMeasured();
      await settle(cameraForView(spotListing, 14.5, { width: 390, height: 480, top: 0, bottom: 280 }), true);
      await openList();
      expect(mapCamera.moves).toEqual([]);
    });

    test("before the person has moved the map, the spot comes into sight instead of the town's centre", async () => {
      await openMeasured();
      expect(screen.getByText(count)).toBeTruthy();
      await openList();
      expect(lastMove()).toEqual({ how: "easeTo", to: movedTo(inSight(usualZoom)) });
      expect(searchButton()).toBeNull();
      expect(onMap()).toBe(9);

      // The map still follows the town once the list is closed.
      await fireEvent.press(screen.getByRole("button", { name: "Close" }));
      await measured("map-sheet", card);
      expect(lastMove()).toEqual({ how: "jumpTo", to: movedTo(onTown({ bottom: card })) });
      expect(screen.getByText(count)).toBeTruthy();
      expect(searchButton()).toBeNull();
    });

    test("before the person has moved the map, a spot in clear view leaves the town in the middle", async () => {
      await openWith(group);
      await measured("map-sheet", 40);
      mapCamera.reset();
      await tapRound(several);
      expect(mapCamera.moves).toEqual([]);
      await measured("map-sheet", 60);
      expect(mapCamera.moves).toEqual([{ how: "jumpTo", to: movedTo(onTown({ bottom: 60 })) }]);
    });

    test("dragging the map while the list is open does not pull it back, also when the bars change", async () => {
      await openMeasured();
      await openList();
      await settle(inSight(usualZoom), false);
      mapCamera.reset();
      await settle({ center: { lat: 53.83, lng: -1.5 }, zoom: usualZoom }, true);
      expect(searchButton()).toBeTruthy();
      await measured("map-sheet", list + 40);
      await measured("map-credit", 48);
      expect(mapCamera.moves).toEqual([]);
      expect(screen.getByText(title)).toBeTruthy();

      // Opening the list again is a new start.
      await fireEvent.press(screen.getByRole("button", { name: "Close" }));
      expect(mapCamera.moves).toEqual([]);
      await tapRound(several);
      expect(lastMove()?.how).toBe("easeTo");
    });
  });

  test("a group with some at one spot zooms in, and at the closest zoom what is left opens the list", async () => {
    // Two are 3 metres apart, which is less than a pin at any zoom. The third is 60 metres away.
    await openWith([print, spotListing, near("group-jazz", 3, 0), near("group-decks", 60, 0)]);
    await tapRound("3 sidequests close together");
    expect(lastMove()?.how).toBe("easeTo");
    expect(screen.queryByTestId("map-spot-list")).toBeNull();
    expect(rounds()).toEqual(["2 sidequests close together"]);
    await settle({ center: spotListing, zoom: maxMapZoom }, true);
    mapCamera.reset();
    await tapRound("2 sidequests close together");
    expect(rows()).toEqual(["Vinyl and mince pies", "Late jazz at the Cellar Room"]);
    expect(mapCamera.moves).toEqual([]);
  });

  test("tapping a round pin that zooms closes the list of another spot", async () => {
    await openWith(group, groupSpot);
    expect(screen.getByText("3 sidequests in this spot")).toBeTruthy();
    await tapRound("2 sidequests close together");
    expect(lastMove()?.how).toBe("easeTo");
    expect(screen.queryByText("3 sidequests in this spot")).toBeNull();
    expect(screen.getByTestId("map-card")).toBeTruthy();
  });

  test("what an open spot hides hangs below its round pin, and tapping it zooms in on them all", async () => {
    await openWith([...group.filter((l) => groupSpot.includes(l.id)), near("group-walk", 12, 0)], groupSpot);
    const under = screen.getByRole("button", { name: "1 more sidequest here" });
    // The chosen round pin is centred on the spot, so its lower half must be cleared first.
    expect(StyleSheet.flatten(under.parent?.props.style)).toMatchObject({ paddingTop: 22 });
    await fireEvent.press(under);
    expect(lastMove()?.how).toBe("easeTo");
    expect(screen.queryByTestId("map-spot-list")).toBeNull();
    expect(pins()).toContain("£14: Lantern walk");
    expect(onMap()).toBe(4);
  });

  test("a round pin and a price pin never share a marker, and another anchor is another marker", async () => {
    // The same first sidequest as a price pin, in a round pin and hidden by the chosen pin.
    await openWith(group);
    const ids = new Set(markers().map((m) => `${m.anchor} ${m.id}`));
    await fireEvent.press(screen.getByLabelText("£9: Ice rink"));
    for (const { anchor, id } of markers()) ids.add(`${anchor} ${id}`);
    await settle({ ...onTown(), zoom: 17 }, false);
    for (const { anchor, id } of markers()) ids.add(`${anchor} ${id}`);
    const anchorOf = new Map<string, string>();
    for (const entry of ids) {
      const [anchor, id] = entry.split(" ") as [string, string];
      expect(anchorOf.get(id) ?? anchor).toBe(anchor);
      anchorOf.set(id, anchor);
    }
    expect(new Set(anchorOf.values())).toEqual(new Set(["bottom", "center", "top"]));
  });

  test("without a map there are no pins of any kind", async () => {
    await act(async () => setScreenPreview({ name: "no map", kind: "listings", listings: group, noMap: true }));
    await renderRouter(appDir, { initialUrl: "/map" });
    expect(await screen.findByText("9 sidequests in this area")).toBeTruthy();
    expect(screen.queryAllByTestId("maplibre-marker", { includeHiddenElements: true })).toHaveLength(0);
  });
});

test("a round pin is at least 44 across, with an edge in the card colour, and red when chosen", async () => {
  const pin = () => screen.getByLabelText("3 sidequests close together");
  const { rerender } = await render(<RoundPin text="3" label="3 sidequests close together" chosen={false} />);
  expect(StyleSheet.flatten(pin().props.style)).toMatchObject({
    width: 44,
    height: 44,
    borderWidth: 2,
    borderColor: colors.card,
    backgroundColor: colors.chipOn,
  });
  expect(StyleSheet.flatten(screen.getByText("3").props.style).color).toBe(colors.onChipOn);
  await rerender(<RoundPin text="3" label="3 sidequests close together" chosen />);
  expect(StyleSheet.flatten(pin().props.style).backgroundColor).toBe(colors.primary);
  expect(StyleSheet.flatten(screen.getByText("3").props.style).color).toBe(colors.onPrimary);
  await rerender(<RoundPin text="+12345" label="3 sidequests close together" chosen />);
  const { width, height } = StyleSheet.flatten(pin().props.style);
  expect(width).toBeGreaterThan(44);
  expect(height).toBe(width);
});
