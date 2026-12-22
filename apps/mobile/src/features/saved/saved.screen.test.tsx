import { accountStateFromPhone, defaultPhoneState, type Listing, sampleListings } from "@app/shared";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { act, fireEvent, renderRouter, screen, within } from "expo-router/testing-library";
import { PHONE_STATE_KEY } from "../../store/phone-state";
import { server } from "../../test/sign-in-server.fake";

// The real app/ folder and root layout, so Saved reads the kept saved list exactly as on the phone.
const appDir = "./app";
// The five saved listings of design/saved.html.
const mockupSaved = [
  "lds-ghosts-lantern-walk",
  "lds-cellar-room-jazz",
  "lds-millennium-ice-rink",
  "lds-relaxed-panto",
  "lds-yorkshire-dales-day-trip",
];

beforeEach(async () => {
  jest.restoreAllMocks();
  await AsyncStorage.clear();
});

async function keep(over: { savedIds?: string[]; reminderHours?: number }) {
  await AsyncStorage.setItem(PHONE_STATE_KEY, JSON.stringify({ ...defaultPhoneState(), ...over }));
}

async function open(query = "") {
  await renderRouter(appDir, { initialUrl: `/saved${query}` });
}

test("the saved list shows the count, the one starting soon and the groups with reminder times", async () => {
  await keep({ savedIds: mockupSaved });
  await open();
  expect(await screen.findByText("5 saved · we’ll remind you before each one starts")).toBeTruthy();
  expect(screen.getByRole("header", { name: "Saved" })).toBeTruthy();
  expect(screen.getByText("Starts in 2 hours")).toBeTruthy();
  expect(screen.getByText("Ghosts of Old Leeds lantern walk")).toBeTruthy();
  expect(screen.getByText("Today, 19:30 · Meets outside Leeds Minster · 0.9 km")).toBeTruthy();
  expect(screen.getByRole("header", { name: "Tonight" })).toBeTruthy();
  expect(screen.getByRole("header", { name: "This weekend" })).toBeTruthy();
  expect(screen.queryByRole("header", { name: "Later" })).toBeNull();
  expect(screen.getByText("Late jazz at the Cellar Room")).toBeTruthy();
  expect(screen.getByText("Reminder at 19:00")).toBeTruthy();
  expect(screen.getByText("Reminder Sat at 12:00")).toBeTruthy();
  expect(screen.getByText("Reminders come 2 hours before.")).toBeTruthy();
});

test("the reminder times follow the hours chosen in Profile", async () => {
  await keep({ savedIds: ["lds-cellar-room-jazz"], reminderHours: 1 });
  await open();
  expect(await screen.findByText("Reminder at 20:00")).toBeTruthy();
  expect(screen.getByText("Reminders come 1 hour before.")).toBeTruthy();
  expect(screen.getByText("1 saved · we’ll remind you before each one starts")).toBeTruthy();
});

test("with nothing saved the empty version shows and leads back to Explore", async () => {
  await open();
  expect(await screen.findByText("Nothing saved yet")).toBeTruthy();
  expect(screen.getByRole("header", { name: "Keep the good ones here" })).toBeTruthy();
  expect(
    screen.getByText("Tap the heart on anything you like. We’ll remind you two hours before it starts."),
  ).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "See what’s on tonight" }));
  expect(screen).toHavePathname("/");
});

test("something saved on Details appears on Saved straight away", async () => {
  await renderRouter(appDir, { initialUrl: "/listing/lds-cellar-room-jazz" });
  await fireEvent.press(await screen.findByRole("button", { name: "Save" }));
  await act(() => router.navigate("/saved"));
  expect(await screen.findByText("Late jazz at the Cellar Room")).toBeTruthy();
  expect(screen.getByText("Reminder at 19:00")).toBeTruthy();
});

test("tapping a card opens its details", async () => {
  await keep({ savedIds: mockupSaved });
  await open();
  await fireEvent.press(await screen.findByText("Late jazz at the Cellar Room"));
  expect(screen).toHavePathname("/listing/lds-cellar-room-jazz");
});

test("View details opens the one starting soon", async () => {
  await keep({ savedIds: mockupSaved });
  await open();
  await fireEvent.press(await screen.findByRole("button", { name: "View details" }));
  expect(screen).toHavePathname("/listing/lds-ghosts-lantern-walk");
});

test("Change opens Profile", async () => {
  await keep({ savedIds: mockupSaved });
  await open();
  await fireEvent.press(await screen.findByRole("button", { name: "Change" }));
  expect(screen).toHavePathname("/profile");
});

test("the developer states show loading, error and empty, and Try again clears the error", async () => {
  await keep({ savedIds: mockupSaved });
  await open("?state=loading");
  expect(await screen.findByText("Loading your saved list…")).toBeTruthy();
  expect(screen.getAllByTestId("saved-skeleton", { includeHiddenElements: true })).toHaveLength(4);

  await act(() => router.setParams({ state: "error" }));
  expect(await screen.findByText("We couldn’t sync your saved list")).toBeTruthy();
  expect(screen.getByText("5 saved")).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("Starts in 2 hours")).toBeTruthy();

  await act(() => router.setParams({ state: "empty" }));
  expect(await screen.findByText("Keep the good ones here")).toBeTruthy();
});

test("the developer full state shows the mockup's saved list with nothing kept", async () => {
  await open("?state=full");
  expect(await screen.findByText("5 saved · we’ll remind you before each one starts")).toBeTruthy();
});

test("with a server, a saved listing stays in Saved and opens after changing town, and unsaving removes it", async () => {
  process.env.EXPO_PUBLIC_API_URL = "https://api.example.com";
  jest.spyOn(console, "warn").mockImplementation(() => {});
  // The real clock is used with a server, so the jazz night has no date yet and never counts as over.
  const jazz = sampleListings().find((l) => l.id === "lds-cellar-room-jazz") as Listing;
  const undated: Listing = { ...jazz, start: null, end: null, dateConfirmed: false, recurring: null };
  const reply = (listings: Listing[]) => ({
    listings,
    fetchedAt: "2026-12-21T12:00:00+00:00",
    sources: { skiddle: "ok", viator: "ok" },
  });
  // A phone with no town picked starts in London, whose reply holds the jazz night; Manchester's reply does not.
  jest.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const body = String(input).includes("lat=53.48") ? reply([]) : reply([undated]);
    return { ok: true, status: 200, json: async () => body } as Response;
  });
  try {
    await renderRouter(appDir, { initialUrl: "/listing/lds-cellar-room-jazz" });
    await fireEvent.press(await screen.findByRole("button", { name: "Save" }));

    await act(() => router.navigate("/profile"));
    await fireEvent.press(await screen.findByRole("button", { name: "Town, London" }));
    await fireEvent.press(within(screen.getByTestId("sheet")).getByRole("button", { name: "Manchester" }));
    await act(() => router.navigate("/saved"));
    expect(await screen.findByText("Late jazz at the Cellar Room")).toBeTruthy();
    expect(screen.getByText("1 saved · we’ll remind you before each one starts")).toBeTruthy();

    await fireEvent.press(screen.getByText("Late jazz at the Cellar Room"));
    expect(screen).toHavePathname("/listing/lds-cellar-room-jazz");
    expect(await screen.findByRole("header", { name: "Late jazz at the Cellar Room" })).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Saved" }));

    await act(() => router.navigate("/saved"));
    expect(await screen.findByText("Nothing saved yet")).toBeTruthy();
  } finally {
    delete process.env.EXPO_PUBLIC_API_URL;
  }
});

test("after signing in, something saved on another phone shows on Saved and opens", async () => {
  process.env.EXPO_PUBLIC_API_URL = "https://api.example.com";
  jest.spyOn(console, "warn").mockImplementation(() => {});
  try {
    const { states } = server();
    const listing: Listing = {
      ...sampleListings()[0],
      title: "Saved on the other phone",
      start: "2099-12-18T20:00:00+00:00",
      end: null,
      recurring: null,
      dateConfirmed: true,
    };
    states.set(
      "sam@example.com",
      accountStateFromPhone({ ...defaultPhoneState(), savedIds: [listing.id] }, [listing], new Date()),
    );
    await fetch("https://api.example.com/api/auth/email-otp/send-verification-otp", {
      method: "POST",
      body: JSON.stringify({ email: "sam@example.com", type: "sign-in" }),
    });
    await renderRouter(appDir, { initialUrl: "/sign-in?email=sam%40example.com&code=123456" });
    await screen.findByRole("header", { name: "You’re signed in" });
    await act(() => router.navigate("/saved"));
    await fireEvent.press(await screen.findByText("Saved on the other phone"));
    expect(screen).toHavePathname(`/listing/${listing.id}`);
    expect(await screen.findByRole("header", { name: "Saved on the other phone" })).toBeTruthy();
  } finally {
    delete process.env.EXPO_PUBLIC_API_URL;
  }
});
