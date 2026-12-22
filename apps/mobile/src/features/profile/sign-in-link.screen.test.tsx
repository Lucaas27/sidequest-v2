import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { act, fireEvent, renderRouter, screen, within } from "expo-router/testing-library";
import { allOn, offline, server } from "../../test/sign-in-server.fake";

// The real app/ folder and root layout, opened at the address the emailed link opens.
const appDir = "./app";
process.env.EXPO_PUBLIC_API_URL = "https://api.example.com";

const rightLink = "/sign-in?email=sam%40example.com&code=123456";
const wrongLink = "/sign-in?email=sam%40example.com&code=000000";
const signInPath = "/api/auth/sign-in/email-otp";

const sheet = () => within(screen.getByTestId("sheet"));
const press = (name: string) => fireEvent.press(sheet().getByRole("button", { name }));
const signInCalls = (asked: { path: string; body: unknown }[]) => asked.filter((a) => a.path === signInPath);

beforeEach(async () => {
  jest.restoreAllMocks();
  await AsyncStorage.clear();
  jest.spyOn(console, "warn").mockImplementation(() => {});
});

// The email was asked for on this phone earlier, so the server knows the code.
async function emailSent(email = "sam@example.com") {
  await fetch("https://api.example.com/api/auth/email-otp/send-verification-otp", {
    method: "POST",
    body: JSON.stringify({ email, type: "sign-in" }),
  });
}

async function onProfile() {
  await screen.findByRole("header", { name: "Make Sidequest yours" });
  expect(screen).toHavePathname("/profile");
}

test("a right link signs in and shows Profile, saying who is signed in", async () => {
  const { asked, sessions } = server();
  await emailSent();
  await renderRouter(appDir, { initialUrl: rightLink });
  await onProfile();
  expect(await sheet().findByRole("header", { name: "You’re signed in" })).toBeTruthy();
  expect(sheet().getByText("You’re using sam@example.com.")).toBeTruthy();
  expect([...sessions.values()]).toEqual(["sam@example.com"]);
  // The code works once, so it must be sent once.
  expect(signInCalls(asked).map((a) => a.body)).toEqual([{ email: "sam@example.com", otp: "123456" }]);
  await press("Done");
  expect(screen.queryByTestId("sheet")).toBeNull();
});

test("an address with a plus sign arrives whole", async () => {
  const { sessions } = server();
  await emailSent("sam+tag@example.com");
  await renderRouter(appDir, { initialUrl: "/sign-in?email=sam%2Btag%40example.com&code=123456" });
  await onProfile();
  expect([...sessions.values()]).toEqual(["sam+tag@example.com"]);
});

test("the email and code do not stay in Profile’s address", async () => {
  server();
  await emailSent();
  await renderRouter(appDir, { initialUrl: wrongLink });
  await onProfile();
  await sheet().findByText(/That code didn’t work/);
  expect(screen).toHaveSearchParams({});
});

test.each([
  ["no query", "/sign-in"],
  ["no code", "/sign-in?email=sam%40example.com"],
  ["a short code", "/sign-in?email=sam%40example.com&code=123"],
  ["a bad email", "/sign-in?email=sam&code=123456"],
  ["two codes", "/sign-in?email=sam%40example.com&code=123456&code=123456"],
])("a link with %s shows Profile, says the link did not work and does not sign in", async (_name, url) => {
  const { asked, sessions } = server();
  await renderRouter(appDir, { initialUrl: url });
  await onProfile();
  expect(await sheet().findByText(/That link didn’t work/)).toBeTruthy();
  // The person can ask for a new link straight away.
  expect(await sheet().findByLabelText("Email")).toBeTruthy();
  expect(signInCalls(asked)).toEqual([]);
  expect(sessions.size).toBe(0);
});

test("a wrong code shows the sheet’s own words on Profile, and typing the right code still works", async () => {
  const { sessions } = server();
  await emailSent();
  await renderRouter(appDir, { initialUrl: wrongLink });
  await onProfile();
  expect(
    await sheet().findByText("That code didn’t work. Check it, or get a new one if it’s more than 5 minutes old."),
  ).toBeTruthy();
  expect(sessions.size).toBe(0);
  await fireEvent.changeText(await sheet().findByLabelText("6-digit code"), "123456");
  await press("Sign in");
  expect(await sheet().findByRole("header", { name: "You’re signed in" })).toBeTruthy();
});

test("with no network the sheet says so and keeps the code for another try", async () => {
  await AsyncStorage.setItem("sidequest.account.v1", JSON.stringify({ options: allOn, email: null }));
  offline();
  await renderRouter(appDir, { initialUrl: rightLink });
  await onProfile();
  expect(await sheet().findByText(/You’re offline/)).toBeTruthy();
  server();
  await emailSent();
  await press("Sign in");
  expect(await sheet().findByRole("header", { name: "You’re signed in" })).toBeTruthy();
});

test("on a phone that has never reached the server, no network still says so", async () => {
  offline();
  await renderRouter(appDir, { initialUrl: rightLink });
  await onProfile();
  expect(await sheet().findByText(/You’re offline/)).toBeTruthy();
  expect(sheet().queryByText(/coming soon/)).toBeNull();
});

test("tapping the link while the sheet waits for the code finishes the sign-in", async () => {
  server();
  await renderRouter(appDir, { initialUrl: "/profile" });
  await onProfile();
  await fireEvent.press(screen.getByRole("button", { name: "Sign in or join free" }));
  await fireEvent.changeText(await sheet().findByLabelText("Email"), "sam@example.com");
  await press("Email me a link");
  await sheet().findByRole("header", { name: "Check your email" });
  await act(() => router.navigate(rightLink));
  expect(await sheet().findByRole("header", { name: "You’re signed in" })).toBeTruthy();
  await onProfile();
  await press("Done");
  // Profile is the one that was already open, with nothing left behind to go back to.
  expect(router.canDismiss()).toBe(false);
});

test("tapping a used link again says the same thing again", async () => {
  server();
  await renderRouter(appDir, { initialUrl: wrongLink });
  await onProfile();
  for (let i = 0; i < 2; i++) {
    await sheet().findByText(/That code didn’t work/);
    await press("Close");
    expect(screen.queryByTestId("sheet")).toBeNull();
    await act(() => router.navigate(wrongLink));
    await screen.findByTestId("sheet");
  }
});

test("while the server is slow it says it is signing in", async () => {
  jest.spyOn(globalThis, "fetch").mockImplementation(() => new Promise(() => {}));
  await renderRouter(appDir, { initialUrl: rightLink });
  expect(await screen.findByText("Signing you in…")).toBeTruthy();
  expect(screen).toHavePathname("/sign-in");
});

test("the developer screen opens each state of the link", async () => {
  server();
  await renderRouter(appDir, { initialUrl: "/dev" });
  for (const [label, words] of [
    ["link did not work", /That link didn’t work/],
    ["link, no network", /You’re offline/],
    ["signed in", /You’re using sam@example\.com/],
  ] as const) {
    await fireEvent.press(await screen.findByText(`Profile sign-in: ${label}`));
    await screen.findByTestId("sheet");
    expect(sheet().getByText(words)).toBeTruthy();
    await press("Close");
    await act(() => router.navigate("/dev"));
  }
  await fireEvent.press(await screen.findByText("Sign-in link: signing in"));
  expect(await screen.findByText("Signing you in…")).toBeTruthy();
});
