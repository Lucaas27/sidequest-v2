import { defaultPhoneState, toggleSaved } from "@app/shared";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { Pressable, Text } from "react-native";
import RootLayout from "../../app/_layout";
import { PHONE_STATE_KEY, PhoneStateProvider, usePhoneState } from "./phone-state";

// AsyncStorage is the library's own in-memory stand-in here (moduleNameMapper in package.json). It keeps its
// contents across renders in a test, as the phone keeps them across restarts.

beforeEach(async () => {
  jest.restoreAllMocks();
  await AsyncStorage.clear();
});

// A tiny screen: shows whether the choices are read, the town and the saved ids; a tap saves or unsaves "b".
function Probe() {
  const { state, ready, update } = usePhoneState();
  return (
    <Pressable onPress={() => update((s) => toggleSaved(s, "b"))}>
      <Text>{`${ready ? "ready" : "loading"} ${state.townSlug} [${state.savedIds.join(",")}]`}</Text>
    </Pressable>
  );
}

function app() {
  return render(
    <PhoneStateProvider>
      <Probe />
    </PhoneStateProvider>,
  );
}

async function storedSavedIds() {
  return JSON.parse((await AsyncStorage.getItem(PHONE_STATE_KEY)) ?? "{}").savedIds;
}

test("a saved item is still saved after the app restarts", async () => {
  const first = await app();
  await fireEvent.press(await screen.findByText("ready leeds []"));
  expect(await screen.findByText("ready leeds [b]")).toBeTruthy();
  await first.unmount();

  await app();
  expect(await screen.findByText("ready leeds [b]")).toBeTruthy();
  expect(await storedSavedIds()).toEqual(["b"]);
});

test("broken stored data does not crash the app; it starts fresh", async () => {
  await AsyncStorage.setItem(PHONE_STATE_KEY, "{not json");
  const first = await app();
  expect(await screen.findByText("ready leeds []")).toBeTruthy();
  await first.unmount();

  await AsyncStorage.setItem(PHONE_STATE_KEY, JSON.stringify({ savedIds: "everything", reminderHours: -1 }));
  await app();
  expect(await screen.findByText("ready leeds []")).toBeTruthy();
});

test("stored choices are read back as they were", async () => {
  const stored = { ...defaultPhoneState(), townSlug: "manchester", savedIds: ["viator-9"] };
  await AsyncStorage.setItem(PHONE_STATE_KEY, JSON.stringify(stored));
  await app();
  expect(await screen.findByText("ready manchester [viator-9]")).toBeTruthy();
});

test("a tap made before the stored choices finish loading is kept", async () => {
  const stored = JSON.stringify(toggleSaved(defaultPhoneState(), "a"));
  // Hold the read back until after the tap, as on a slow phone.
  let finishRead: (raw: string) => void = () => {};
  jest.spyOn(AsyncStorage, "getItem").mockReturnValueOnce(
    new Promise<string | null>((resolve) => {
      finishRead = resolve;
    }),
  );
  await app();
  await fireEvent.press(screen.getByText("loading leeds []"));
  expect(screen.getByText("loading leeds [b]")).toBeTruthy();
  await act(async () => finishRead(stored));
  expect(await screen.findByText("ready leeds [a,b]")).toBeTruthy();
  expect(await storedSavedIds()).toEqual(["a", "b"]);
});

// The real root layout with the same routes as app/, each showing the probe.
const routes = { _layout: RootLayout, "(tabs)/index": Probe, "listing/[id]": Probe, quiz: Probe };

test("the root layout gives every screen the kept choices", async () => {
  const first = await renderRouter(routes, { initialUrl: "/" });
  await fireEvent.press(await screen.findByText("ready leeds []"));
  expect(await screen.findByText("ready leeds [b]")).toBeTruthy();
  await first.unmount();

  await renderRouter(routes, { initialUrl: "/" });
  expect(await screen.findByText("ready leeds [b]")).toBeTruthy();
});

test("using the hook outside the provider says so plainly", async () => {
  jest.spyOn(console, "error").mockImplementation(() => {});
  await expect(render(<Probe />)).rejects.toThrow("usePhoneState must be used inside PhoneStateProvider");
});
