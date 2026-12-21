import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { act, fireEvent, renderRouter, screen, within } from "expo-router/testing-library";
import { Linking } from "react-native";
import { PHONE_STATE_KEY } from "../../store/phone-state";

// The real app/ folder and root layout, so Profile changes the same kept choices Explore reads.
const appDir = "./app";
// Privacy and Help open pages on the API, whose address the build gives the app.
process.env.EXPO_PUBLIC_API_URL = "https://api.example.com";

beforeEach(async () => {
  jest.restoreAllMocks();
  await AsyncStorage.clear();
  // With a server address the listings store asks for listings; tests never go online.
  jest.spyOn(globalThis, "fetch").mockImplementation(() => Promise.reject(new Error("no network in tests")));
  jest.spyOn(console, "warn").mockImplementation(() => {});
});

async function openProfile() {
  await renderRouter(appDir, { initialUrl: "/profile" });
  await screen.findByRole("header", { name: "Make Sidequest yours" });
}

async function stored() {
  return JSON.parse((await AsyncStorage.getItem(PHONE_STATE_KEY)) ?? "{}");
}

test("shows the panel, the sections and the money note as in the mockup", async () => {
  await openProfile();
  expect(screen.getByRole("header", { name: "Profile" })).toBeTruthy();
  expect(screen.getByText("See every pick, not just 3 a day (6 at weekends)")).toBeTruthy();
  expect(screen.getByText("Keep your saved list on all your devices")).toBeTruthy();
  expect(screen.getByText("Get the weekly email of picks for your town")).toBeTruthy();
  for (const h of ["Your town", "What you like", "Staying in touch", "About"]) {
    expect(screen.getByRole("header", { name: h })).toBeTruthy();
  }
  // A new phone with location off and a server address starts in London.
  expect(screen.getByRole("button", { name: "Town, London" })).toBeTruthy();
  expect(screen.getByText("If it’s off, we show London")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Budget, Any budget" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Distance, Any distance" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Moods, Any" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Saved reminders, 2 hours before" })).toBeTruthy();
  // Profile ends with About: no fee note or sources and version line under it.
  expect(screen.queryByTestId("sheet")).toBeNull();
  expect(screen.queryByText(/may pay us a small fee/)).toBeNull();
  expect(screen.queryByText(/^Listings from Skiddle and Viator/)).toBeNull();
});

test("changing the town on Profile changes it on Explore", async () => {
  await openProfile();
  await fireEvent.press(screen.getByRole("button", { name: "Town, London" }));
  const sheet = within(screen.getByTestId("sheet"));
  expect(sheet.getByRole("header", { name: "Choose a town" })).toBeTruthy();
  await fireEvent.press(sheet.getByRole("button", { name: "Manchester" }));
  expect(screen.queryByTestId("sheet")).toBeNull();
  expect(screen.getByRole("button", { name: "Town, Manchester" })).toBeTruthy();
  expect((await stored()).townSlug).toBe("manchester");
  expect((await stored()).townPicked).toBe(true);

  await act(() => router.navigate("/"));
  expect(await screen.findByLabelText("Change town, now Manchester")).toBeTruthy();
});

test("the weekly email switch is on from the start, and turning it off saves", async () => {
  await openProfile();
  expect(screen.getByText("Picks for your town every Thursday.")).toBeTruthy();
  const toggle = screen.getByRole("switch", { name: "Weekly email" });
  expect(toggle.props.value).toBe(true);
  expect(toggle.props.disabled).toBeFalsy();
  await fireEvent(toggle, "valueChange", false);
  expect(screen.getByRole("switch", { name: "Weekly email" }).props.value).toBe(false);
  expect((await stored()).weeklyEmail).toBe(false);
  await fireEvent(screen.getByRole("switch", { name: "Weekly email" }), "valueChange", true);
  expect(screen.getByRole("switch", { name: "Weekly email" }).props.value).toBe(true);
  expect((await stored()).weeklyEmail).toBe(true);
});

test("the weekly email stays off after the app starts again", async () => {
  await AsyncStorage.setItem(PHONE_STATE_KEY, JSON.stringify({ weeklyEmail: false }));
  await openProfile();
  expect(screen.getByRole("switch", { name: "Weekly email" }).props.value).toBe(false);
});

test("the weekly email line does not change with the town", async () => {
  await AsyncStorage.setItem(PHONE_STATE_KEY, JSON.stringify({ townSlug: "manchester", townPicked: true }));
  await openProfile();
  expect(screen.getByRole("button", { name: "Town, Manchester" })).toBeTruthy();
  expect(screen.getByText("Picks for your town every Thursday.")).toBeTruthy();
});

test("the reminder choice saves", async () => {
  await openProfile();
  await fireEvent.press(screen.getByRole("button", { name: "Saved reminders, 2 hours before" }));
  const sheet = within(screen.getByTestId("sheet"));
  expect(sheet.getByRole("button", { name: "2 hours before" }).props.accessibilityState).toMatchObject({
    selected: true,
  });
  await fireEvent.press(sheet.getByRole("button", { name: "4 hours before" }));
  await fireEvent.press(sheet.getByRole("button", { name: "Done" }));
  expect(screen.getByRole("button", { name: "Saved reminders, 4 hours before" })).toBeTruthy();
  expect((await stored()).reminderHours).toBe(4);
});

test("budget, distance and moods change the filters Explore uses, and family picks first saves", async () => {
  await openProfile();
  await fireEvent.press(screen.getByRole("button", { name: "Budget, Any budget" }));
  await fireEvent.press(within(screen.getByTestId("sheet")).getByRole("button", { name: "Under £20" }));
  await fireEvent.press(within(screen.getByTestId("sheet")).getByRole("button", { name: "Done" }));
  expect(screen.getByRole("button", { name: "Budget, Under £20" })).toBeTruthy();

  await fireEvent.press(screen.getByRole("button", { name: "Distance, Any distance" }));
  await fireEvent.press(within(screen.getByTestId("sheet")).getByRole("button", { name: "Within 10 km" }));
  await fireEvent.press(within(screen.getByTestId("sheet")).getByRole("button", { name: "Done" }));

  await fireEvent.press(screen.getByRole("button", { name: "Moods, Any" }));
  await fireEvent.press(within(screen.getByTestId("sheet")).getByRole("button", { name: "Chilled" }));
  await fireEvent.press(within(screen.getByTestId("sheet")).getByRole("button", { name: "Outdoorsy" }));
  await fireEvent.press(within(screen.getByTestId("sheet")).getByRole("button", { name: "Done" }));
  expect(screen.getByRole("button", { name: "Moods, Chilled, Outdoorsy" })).toBeTruthy();

  await fireEvent(screen.getByRole("switch", { name: "Show family picks first" }), "valueChange", true);
  const s = await stored();
  expect(s.filters).toMatchObject({ budget: "under20", maxKm: 10, moods: ["chilled", "outdoorsy"], familyFirst: true });
  expect(s.familyFirst).toBe(true);
});

test("Sign in or join free opens a short sheet saying accounts are coming soon", async () => {
  await openProfile();
  await fireEvent.press(screen.getByRole("button", { name: "Sign in or join free" }));
  const sheet = within(screen.getByTestId("sheet"));
  expect(sheet.getByRole("header", { name: "Accounts are coming soon" })).toBeTruthy();
  await fireEvent.press(sheet.getByRole("button", { name: "OK" }));
  expect(screen.queryByTestId("sheet")).toBeNull();
});

test("Is Sidequest free? explains the fee, and Privacy and Help open the API's pages", async () => {
  const open = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
  await openProfile();
  expect(screen.queryByText("How Sidequest makes money")).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Is Sidequest free?" }));
  const sheet = within(screen.getByTestId("sheet"));
  expect(sheet.getByRole("header", { name: "Is Sidequest free?" })).toBeTruthy();
  expect(screen.queryByText("How Sidequest makes money")).toBeNull();
  expect(sheet.getByText(/may pay us a small fee/)).toBeTruthy();
  expect(sheet.getByText(/Your price stays the same/)).toBeTruthy();
  await fireEvent.press(sheet.getByRole("button", { name: "OK" }));

  await fireEvent.press(screen.getByRole("button", { name: "Privacy" }));
  expect(open).toHaveBeenLastCalledWith("https://api.example.com/privacy");
  await fireEvent.press(screen.getByRole("button", { name: "Help and feedback" }));
  expect(open).toHaveBeenLastCalledWith("https://api.example.com/support");
});

test("on staging a Developer row at the bottom opens the developer screen", async () => {
  await openProfile();
  await fireEvent.press(screen.getByRole("button", { name: "Developer" }));
  expect(await screen.findByTestId("dev-screen")).toBeTruthy();
});
