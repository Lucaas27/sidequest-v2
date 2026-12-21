import { fireEvent, render, screen } from "@testing-library/react-native";
import DevRoute from "../../app/dev";

jest.mock("expo-router", () => ({
  Redirect: ({ href }: { href: string }) => {
    const { Text } = require("react-native");
    return <Text>redirect:{href}</Text>;
  },
  useRouter: () => ({ push: mockPush }),
}));

const mockEnabled = jest.fn();
const mockPush = jest.fn();
jest.mock("./dev-enabled", () => ({ devEnabled: () => mockEnabled() }));

test("renders the developer screen when dev is enabled", async () => {
  mockEnabled.mockReturnValue(true);
  await render(<DevRoute />);
  expect(screen.getByText("Developer")).toBeTruthy();
});

test("redirects home when dev is disabled", async () => {
  mockEnabled.mockReturnValue(false);
  await render(<DevRoute />);
  expect(screen.getByText("redirect:/")).toBeTruthy();
});

test("the developer screen shows the shared pieces and can switch them to dark", async () => {
  mockEnabled.mockReturnValue(true);
  await render(<DevRoute />);
  expect(screen.getByText("Pieces")).toBeTruthy();
  expect(screen.getAllByTestId("listing-card").length).toBeGreaterThan(0);
  expect(screen.getByText("Help me choose")).toBeTruthy();
  await fireEvent.press(screen.getByText("Dark"));
  expect(screen.getByTestId("scheme-dark").props.accessibilityState).toMatchObject({ selected: true });
});

test("the developer screen opens Details in its full, empty, loading and error states", async () => {
  mockEnabled.mockReturnValue(true);
  await render(<DevRoute />);
  for (const state of ["full", "empty", "loading", "error"]) {
    await fireEvent.press(screen.getByText(`Details: ${state}`));
  }
  const pushed = mockPush.mock.calls.map(([to]) => to.params);
  expect(pushed).toEqual([
    { id: "lds-ghosts-lantern-walk" },
    { id: "dev-gone-listing" },
    { id: "lds-ghosts-lantern-walk", state: "loading" },
    { id: "lds-ghosts-lantern-walk", state: "error" },
  ]);
});

test("the developer screen opens the quiz in its full, empty, loading and error states, at question 2", async () => {
  mockEnabled.mockReturnValue(true);
  mockPush.mockClear();
  await render(<DevRoute />);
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
  await render(<DevRoute />);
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
