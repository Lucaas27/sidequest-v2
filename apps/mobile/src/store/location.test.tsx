import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import * as Location from "expo-location";
import { Pressable, Text } from "react-native";
import { LocationProvider, useMyLocation } from "./location";
import { PHONE_STATE_KEY, PhoneStateProvider } from "./phone-state";

// expo-location talks to the phone's GPS, which a test does not have, so its two calls are stood in for here.
// The kept choices and the hook are the real code.
jest.mock("expo-location", () => ({
  ...jest.requireActual("expo-location"),
  requestForegroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
}));

const nearLeeds = { latitude: 53.8, longitude: -1.55 };

function allowLocation(granted: boolean) {
  const ask = jest
    .mocked(Location.requestForegroundPermissionsAsync)
    .mockReset()
    .mockResolvedValue({ granted, status: granted ? "granted" : "denied" } as Location.LocationPermissionResponse);
  const where = jest
    .mocked(Location.getCurrentPositionAsync)
    .mockReset()
    .mockResolvedValue({ coords: nearLeeds, timestamp: 0 } as Location.LocationObject);
  return { ask, where };
}

beforeEach(async () => {
  jest.restoreAllMocks();
  await AsyncStorage.clear();
});

function Probe() {
  const { point, status, note, setUseLocation } = useMyLocation();
  return (
    <>
      <Text>{`${status} ${point ? `${point.lat},${point.lng}` : "none"}`}</Text>
      <Text>{note}</Text>
      <Pressable onPress={() => setUseLocation(true)}>
        <Text>on</Text>
      </Pressable>
      <Pressable onPress={() => setUseLocation(false)}>
        <Text>off</Text>
      </Pressable>
    </>
  );
}

function app() {
  return render(
    <PhoneStateProvider>
      <LocationProvider>
        <Probe />
      </LocationProvider>
    </PhoneStateProvider>,
  );
}

const stored = async () => JSON.parse((await AsyncStorage.getItem(PHONE_STATE_KEY)) ?? "{}");

test("with location off it never asks, and measures from London", async () => {
  const { ask, where } = allowLocation(true);
  await app();
  expect(await screen.findByText("off none")).toBeTruthy();
  expect(screen.getByText("If it’s off, we show London")).toBeTruthy();
  expect(ask).not.toHaveBeenCalled();
  expect(where).not.toHaveBeenCalled();
});

test("turning it on asks once, then gives where the phone is, and stays on after a restart", async () => {
  const { ask } = allowLocation(true);
  const first = await app();
  await fireEvent.press(await screen.findByText("on"));
  expect(await screen.findByText("on 53.8,-1.55")).toBeTruthy();
  expect(ask).toHaveBeenCalledTimes(1);
  expect((await stored()).useLocation).toBe(true);
  await first.unmount();

  await app();
  expect(await screen.findByText("on 53.8,-1.55")).toBeTruthy();
  await fireEvent.press(screen.getByText("off"));
  expect(await screen.findByText("off none")).toBeTruthy();
  expect((await stored()).useLocation).toBe(false);
});

test("when the phone refuses, it turns back off and says London is shown", async () => {
  const { where } = allowLocation(false);
  await app();
  await fireEvent.press(await screen.findByText("on"));
  expect(await screen.findByText("denied none")).toBeTruthy();
  expect(screen.getByText("Location isn’t allowed, so we show London. You can allow it in Settings.")).toBeTruthy();
  expect(where).not.toHaveBeenCalled();
  expect((await stored()).useLocation).toBe(false);
});

test("when the phone cannot find itself, it says so and uses London", async () => {
  allowLocation(true);
  jest.mocked(Location.getCurrentPositionAsync).mockRejectedValue(new Error("no fix"));
  jest.spyOn(console, "warn").mockImplementation(() => {});
  await app();
  await act(async () => fireEvent.press(await screen.findByText("on")));
  expect(await screen.findByText("failed none")).toBeTruthy();
  expect(screen.getByText("We couldn’t find where you are, so we show London.")).toBeTruthy();
});
