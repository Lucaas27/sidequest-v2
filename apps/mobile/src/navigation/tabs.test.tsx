import { colors, darkColors } from "@app/ui";
import { renderRouter, screen, within } from "expo-router/testing-library";
import { useColorScheme } from "react-native";

// The real app/ folder, so the test checks the routes the phone actually gets. The test lives here, not in
// app/, because every file in app/ becomes a screen.
// Jest runs from apps/mobile, and renderRouter reads the folder relative to that.
const appDir = "./app";

jest.mock("react-native/Libraries/Utilities/useColorScheme", () => ({
  __esModule: true,
  default: jest.fn(() => "light"),
}));
const mockScheme = useColorScheme as jest.Mock;

function tabColor(name: string) {
  const label = within(screen.getByLabelText(new RegExp(`^${name}, tab`))).getByText(name);
  return [label.props.style].flat(Infinity).reduce((c, s) => s?.color ?? c, undefined);
}

test("the app opens on Explore with four tabs at the bottom", async () => {
  await renderRouter(appDir, { initialUrl: "/" });
  expect(screen).toHavePathname("/");
  for (const name of ["Explore", "Map", "Saved", "Profile"]) {
    expect(screen.getByLabelText(new RegExp(`^${name}, tab`))).toBeTruthy();
  }
  expect(await screen.findByRole("header", { name: "What’s on tonight" })).toBeTruthy();
});

test("the active tab is deep red in light mode", async () => {
  mockScheme.mockReturnValue("light");
  await renderRouter(appDir, { initialUrl: "/" });
  expect(tabColor("Explore")).toBe(colors.primary);
  expect(tabColor("Map")).toBe(colors.textSecondary);
});

test("the active tab is soft pink in dark mode", async () => {
  mockScheme.mockReturnValue("dark");
  await renderRouter(appDir, { initialUrl: "/" });
  expect(tabColor("Explore")).toBe(darkColors.primary);
});

test("/map shows the map of the chosen town", async () => {
  await renderRouter(appDir, { initialUrl: "/map" });
  expect((await screen.findByTestId("map")).props.accessibilityLabel).toBe("Map of Leeds city centre");
});

test.each([
  ["/saved", "Saved"],
  ["/profile", "Profile"],
])("%s shows the %s screen", async (url, title) => {
  await renderRouter(appDir, { initialUrl: url });
  expect(screen.getByRole("header", { name: title })).toBeTruthy();
});

test("Details and the quiz have their own routes", async () => {
  await renderRouter(appDir, { initialUrl: "/listing/lds-ghosts-lantern-walk" });
  expect(await screen.findByRole("header", { name: "Ghosts of Old Leeds lantern walk" })).toBeTruthy();
  await renderRouter(appDir, { initialUrl: "/quiz" });
  expect(await screen.findByRole("header", { name: "How much time have you got?" })).toBeTruthy();
});
