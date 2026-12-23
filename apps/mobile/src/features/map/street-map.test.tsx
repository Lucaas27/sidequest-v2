import { themeFor } from "@app/ui";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { mapCamera, mapStreets } from "../../test/maplibre.fake";
import { mapStyle, streetLayerIds } from "./map-style.logic";
import { StreetMap } from "./street-map";
import type { StreetMapProps } from "./street-map.types";

const leeds = { lat: 53.7997, lng: -1.5492 };
const york = { lat: 53.96, lng: -1.0873 };

const props = (over: Partial<StreetMapProps> = {}): StreetMapProps => ({
  theme: themeFor("light"),
  target: { id: 1, animate: false, center: leeds, zoom: 13 },
  minZoom: 8,
  maxZoom: 18,
  label: "Map of Leeds city centre",
  markers: [],
  covered: false,
  onSettle: () => {},
  onStreets: () => {},
  onCannotDraw: () => {},
  ...over,
});

const map = () => screen.getByTestId("maplibre-map");
const camera = () => screen.getByTestId("maplibre-camera");

test("opens on the target, with its zoom limits, name and colours, and without moving", async () => {
  await render(<StreetMap {...props()} />);
  expect(camera().props).toMatchObject({
    initialViewState: { center: [leeds.lng, leeds.lat], zoom: 13 },
    minZoom: 8,
    maxZoom: 18,
  });
  expect(map().props.accessibilityLabel).toBe("Map of Leeds city centre");
  expect(map().props.mapStyle).toEqual(mapStyle(themeFor("light")));
  expect(mapCamera.moves).toEqual([]);
});

test("cannot be turned or tilted, and shows no logo, compass or credit of the library's own", async () => {
  await render(<StreetMap {...props()} />);
  expect(map().props).toMatchObject({
    touchRotate: false,
    touchPitch: false,
    logo: false,
    compass: false,
    attribution: false,
  });
  // The app works out the covered part itself, so the library must not shift the middle as well.
  expect(map().props).not.toHaveProperty("contentInset");
  expect(camera().props).not.toHaveProperty("padding");
  expect(camera().props.initialViewState).not.toHaveProperty("padding");
});

test("moves only when the target has a new number", async () => {
  const { rerender } = await render(<StreetMap {...props()} />);
  await rerender(<StreetMap {...props({ target: { id: 1, animate: true, center: york, zoom: 15 } })} />);
  expect(mapCamera.moves).toEqual([]);

  await rerender(<StreetMap {...props({ target: { id: 2, animate: true, center: york, zoom: 15 } })} />);
  await rerender(<StreetMap {...props({ target: { id: 3, animate: false, center: leeds, zoom: 12 } })} />);
  await rerender(<StreetMap {...props({ target: { id: 3, animate: false, center: leeds, zoom: 12 } })} />);
  expect(mapCamera.moves).toEqual([
    { how: "easeTo", to: { center: [york.lng, york.lat], zoom: 15 } },
    { how: "jumpTo", to: { center: [leeds.lng, leeds.lat], zoom: 12 } },
  ]);
});

// The phone drops a move that comes before its map is ready, which happens when the bars are measured at the start.
test("a move asked for before the phone's map is ready is made again once it is", async () => {
  const { rerender } = await render(<StreetMap {...props()} />);
  await rerender(<StreetMap {...props({ target: { id: 2, animate: false, center: york, zoom: 15 } })} />);
  mapCamera.reset();
  await fireEvent(map(), "didFinishLoadingStyle");
  expect(mapCamera.moves).toEqual([{ how: "jumpTo", to: { center: [york.lng, york.lat], zoom: 15 } }]);

  // Loading the other theme's colours later must not take the person back there.
  mapCamera.reset();
  await fireEvent(map(), "didFinishLoadingStyle");
  expect(mapCamera.moves).toEqual([]);
});

test("a new theme changes the colours and keeps the position", async () => {
  const { rerender } = await render(<StreetMap {...props()} />);
  const before = map().props.mapStyle;
  await rerender(<StreetMap {...props({ label: "Map of York" })} />);
  // The same colours are not loaded again each time something else changes.
  expect(map().props.mapStyle).toBe(before);

  await rerender(<StreetMap {...props({ theme: themeFor("dark") })} />);
  expect(map().props.mapStyle).toEqual(mapStyle(themeFor("dark")));
  expect(mapCamera.moves).toEqual([]);
});

test("says where the map came to rest, and whether a person moved it", async () => {
  const onSettle = jest.fn();
  await render(<StreetMap {...props({ onSettle })} />);
  const rest = (userInteraction: boolean) => ({
    nativeEvent: { center: [york.lng, york.lat], zoom: 14.5, userInteraction },
  });
  await fireEvent(map(), "regionDidChange", rest(true));
  await fireEvent(map(), "regionDidChange", rest(false));
  expect(onSettle.mock.calls).toEqual([
    [{ center: york, zoom: 14.5 }, true],
    [{ center: york, zoom: 14.5 }, false],
  ]);
});

test("each marker stands on its place by its own anchor, at one of three levels", async () => {
  const markers: StreetMapProps["markers"] = [
    { id: "a", ...leeds, anchor: "bottom", level: "usual", node: <Text>£14</Text> },
    { id: "b", ...york, anchor: "center", level: "top", node: <Text>Free</Text> },
    { id: "c", ...york, anchor: "center", level: "behind", size: 128, node: <View /> },
  ];
  await render(<StreetMap {...props({ markers })} />);
  const [a, b, c] = screen.getAllByTestId("maplibre-marker");
  expect(a?.props).toMatchObject({ id: "a", lngLat: [leeds.lng, leeds.lat], anchor: "bottom" });
  expect(b?.props).toMatchObject({ id: "b", lngLat: [york.lng, york.lat], anchor: "center" });
  const height = (marker: typeof a) => StyleSheet.flatten(marker?.props.style).zIndex;
  expect(c?.props).toMatchObject({ id: "c", lngLat: [york.lng, york.lat], anchor: "center" });
  expect([c, a, b].map(height)).toEqual([0, 1, 2]);
});

test("one tap on a marker counts once, because only the pin inside listens", async () => {
  const onPress = jest.fn();
  const node = (
    <Pressable onPress={onPress}>
      <Text>£14</Text>
    </Pressable>
  );
  await render(<StreetMap {...props({ markers: [{ id: "a", ...leeds, anchor: "bottom", level: "usual", node }] })} />);
  expect(screen.getByTestId("maplibre-marker").props).not.toHaveProperty("onPress");
  await fireEvent.press(screen.getByText("£14"));
  expect(onPress).toHaveBeenCalledTimes(1);
});

// The phone's library gives touches to the newest marker first, whatever its level, so the marker's own box must be tiny.
test("a marker behind the pins takes no taps, is hidden from screen readers, and its picture is centred on the place", async () => {
  const onPress = jest.fn();
  const node = (
    <Pressable testID="picture" onPress={onPress} style={{ width: 128, height: 128 }}>
      <Text>around here</Text>
    </Pressable>
  );
  const behind = { id: "a", ...leeds, anchor: "center", level: "behind", size: 128, node } as const;
  await render(<StreetMap {...props({ markers: [behind] })} />);
  expect(screen.queryByTestId("picture")).toBeNull();
  const picture = screen.getByTestId("picture", { includeHiddenElements: true });
  await fireEvent.press(picture);
  expect(onPress).not.toHaveBeenCalled();

  const box = picture.parent;
  expect(box?.props).toMatchObject({
    pointerEvents: "none",
    accessibilityElementsHidden: true,
    importantForAccessibility: "no-hide-descendants",
  });
  // The picture starts at the top left corner of the box, which is itself centred on the place.
  expect(StyleSheet.flatten(box?.props.style)).toEqual({ width: 1, height: 1 });
  expect(screen.getByTestId("maplibre-marker").props.offset).toEqual([-63.5, -63.5]);
});

test("while covered, it stays the same map but takes no taps and is hidden from screen readers", async () => {
  const { rerender } = await render(<StreetMap {...props()} />);
  const before = map();
  await rerender(<StreetMap {...props({ covered: true })} />);
  expect(screen.queryByTestId("maplibre-map")).toBeNull();
  const hidden = screen.getByTestId("maplibre-map", { includeHiddenElements: true });
  expect(hidden).toBe(before);
  expect(hidden.parent?.props).toMatchObject({
    pointerEvents: "none",
    accessibilityElementsHidden: true,
    importantForAccessibility: "no-hide-descendants",
  });
  await rerender(<StreetMap {...props()} />);
  expect(map()).toBe(before);
});

describe("noticing that streets have arrived", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());
  const wait = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));

  test("asks the map once a second for anything drawn from map data, says so once, and stops asking", async () => {
    mapStreets.arrived = false;
    const onStreets = jest.fn();
    const { rerender } = await render(<StreetMap {...props({ onStreets })} />);
    await wait(3000);
    expect(mapStreets.asked).toEqual(Array(3).fill({ layers: streetLayerIds(mapStyle(themeFor("light"))) }));
    expect(onStreets).not.toHaveBeenCalled();

    mapStreets.arrived = true;
    await wait(1000);
    expect(onStreets).toHaveBeenCalledTimes(1);
    // Neither time nor a new theme starts the questions again.
    await rerender(<StreetMap {...props({ onStreets, theme: themeFor("dark") })} />);
    await wait(5000);
    expect(mapStreets.asked).toHaveLength(4);
    expect(onStreets).toHaveBeenCalledTimes(1);
  });

  test("never asks while a question is unanswered", async () => {
    let answer: (found: unknown[]) => void = () => {};
    mapStreets.answer = () =>
      new Promise((resolve) => {
        answer = resolve;
      });
    await render(<StreetMap {...props()} />);
    await wait(5000);
    expect(mapStreets.asked).toHaveLength(1);
    await act(async () => answer([]));
    await wait(1000);
    expect(mapStreets.asked).toHaveLength(2);
  });

  test("a question that fails means nothing yet", async () => {
    mapStreets.answer = () => Promise.reject(new Error("the map is not ready"));
    const onStreets = jest.fn();
    await render(<StreetMap {...props({ onStreets })} />);
    await wait(2000);
    expect(mapStreets.asked).toHaveLength(2);
    expect(onStreets).not.toHaveBeenCalled();
    mapStreets.answer = null;
    await wait(1000);
    expect(onStreets).toHaveBeenCalledTimes(1);
  });

  test("a map that is gone asks nothing more, and its late answer is ignored", async () => {
    let answer: (found: unknown[]) => void = () => {};
    mapStreets.answer = () =>
      new Promise((resolve) => {
        answer = resolve;
      });
    const onStreets = jest.fn();
    const { unmount } = await render(<StreetMap {...props({ onStreets })} />);
    await wait(1000);
    await unmount();
    await act(async () => answer([{}]));
    await wait(5000);
    expect(mapStreets.asked).toHaveLength(1);
    expect(onStreets).not.toHaveBeenCalled();
  });
});
