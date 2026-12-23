import { darkColors } from "@app/ui";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { useColorScheme } from "react-native";
import DevRoute from "../../app/dev";
import { ListingsProvider } from "../store/listings";
import { LocationProvider } from "../store/location";
import { PhoneStateProvider } from "../store/phone-state";

jest.mock("react-native/Libraries/Utilities/useColorScheme", () => ({
  __esModule: true,
  default: jest.fn(() => "light"),
}));
const mockScheme = useColorScheme as jest.Mock;
const colorOf = (text: string) =>
  [screen.getByText(text).props.style].flat(Infinity).reduce((c, s) => s?.color ?? c, undefined);

jest.mock("expo-router", () => ({
  Redirect: ({ href }: { href: string }) => {
    const { Text } = require("react-native");
    return <Text>redirect:{href}</Text>;
  },
  useRouter: () => ({ push: mockPush }),
}));

// The group preview asks for the current town and time, so the screen needs the providers it has in the app.
const openDev = () =>
  render(
    <PhoneStateProvider>
      <LocationProvider>
        <ListingsProvider>
          <DevRoute />
        </ListingsProvider>
      </LocationProvider>
    </PhoneStateProvider>,
  );

const mockEnabled = jest.fn();
jest.mock("expo-updates", () => ({
  isEnabled: true,
  isEmbeddedLaunch: false,
  updateId: "5e93250a-3dc2-4ed0-b893-32d26cf6b393",
  createdAt: null,
  channel: "staging",
  runtimeVersion: null,
}));

const mockPush = jest.fn();
jest.mock("./dev-enabled", () => ({ devEnabled: () => mockEnabled() }));

test("renders the developer screen when dev is enabled", async () => {
  mockEnabled.mockReturnValue(true);
  await openDev();
  expect(screen.getByText("Developer")).toBeTruthy();
});

test("the developer screen shows which update is running and offers the latest", async () => {
  mockEnabled.mockReturnValue(true);
  await openDev();
  expect(screen.getByText("Running: update 5e93250a")).toBeTruthy();
  expect(screen.getByText("Channel: staging")).toBeTruthy();
  expect(screen.getByText("Get latest update")).toBeTruthy();
});

test("redirects home when dev is disabled", async () => {
  mockEnabled.mockReturnValue(false);
  await openDev();
  expect(screen.getByText("redirect:/")).toBeTruthy();
});

test("the developer screen shows the shared pieces and can switch them to dark", async () => {
  mockEnabled.mockReturnValue(true);
  await openDev();
  expect(screen.getByText("Pieces")).toBeTruthy();
  expect(screen.getAllByTestId("listing-card").length).toBeGreaterThan(0);
  expect(screen.getByText("Help me choose")).toBeTruthy();
  await fireEvent.press(screen.getByText("Dark"));
  expect(screen.getByTestId("scheme-dark").props.accessibilityState).toMatchObject({ selected: true });
});

test("the developer screen opens Details in its full, empty, loading, error and locked states", async () => {
  mockEnabled.mockReturnValue(true);
  await openDev();
  for (const state of ["full", "empty", "loading", "error", "locked"]) {
    await fireEvent.press(screen.getByText(`Details: ${state}`));
  }
  const pushed = mockPush.mock.calls.map(([to]) => to.params);
  expect(pushed).toEqual([
    { id: "lds-ghosts-lantern-walk" },
    { id: "dev-gone-listing" },
    { id: "lds-ghosts-lantern-walk", state: "loading" },
    { id: "lds-ghosts-lantern-walk", state: "error" },
    { id: "lds-ghosts-lantern-walk", state: "locked" },
  ]);
});

test("the developer screen opens the quiz in its full, empty, loading and error states, at question 2", async () => {
  mockEnabled.mockReturnValue(true);
  mockPush.mockClear();
  await openDev();
  for (const state of ["full", "empty", "loading", "error"]) {
    await fireEvent.press(screen.getByText(`Quiz: ${state}`));
  }
  expect(mockPush.mock.calls.map(([to]) => to)).toEqual([
    { pathname: "/quiz", params: { step: "1" } },
    { pathname: "/quiz", params: { step: "1", state: "empty" } },
    { pathname: "/quiz", params: { step: "1", state: "loading" } },
    { pathname: "/quiz", params: { step: "1", state: "error" } },
  ]);
});

test("the developer screen opens Saved in its full, empty, loading and error states", async () => {
  mockEnabled.mockReturnValue(true);
  mockPush.mockClear();
  await openDev();
  for (const state of ["full", "empty", "loading", "error"]) {
    await fireEvent.press(screen.getByText(`Saved: ${state}`));
  }
  expect(mockPush.mock.calls.map(([to]) => to)).toEqual([
    { pathname: "/saved", params: { state: "full" } },
    { pathname: "/saved", params: { state: "empty" } },
    { pathname: "/saved", params: { state: "loading" } },
    { pathname: "/saved", params: { state: "error" } },
  ]);
});

test("in dark mode the developer screen uses the dark background and light text, so every state can be checked", async () => {
  mockEnabled.mockReturnValue(true);
  mockScheme.mockReturnValue("dark");
  await openDev();
  expect(colorOf("Developer")).toBe(darkColors.text);
  expect(colorOf("Explore: real data")).toBe(darkColors.text);
  expect(colorOf("Saved: full")).toBe(darkColors.text);
  const page = screen.getByTestId("dev-screen");
  expect([page.props.style].flat(Infinity).reduce((c, s) => s?.backgroundColor ?? c, undefined)).toBe(
    darkColors.background,
  );
  mockScheme.mockReturnValue("light");
});
