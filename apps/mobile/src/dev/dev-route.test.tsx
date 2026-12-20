import { fireEvent, render, screen } from "@testing-library/react-native";
import DevRoute from "../../app/dev";

jest.mock("expo-router", () => ({
  Redirect: ({ href }: { href: string }) => {
    const { Text } = require("react-native");
    return <Text>redirect:{href}</Text>;
  },
  useRouter: () => ({ push: jest.fn() }),
}));

const mockEnabled = jest.fn();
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
