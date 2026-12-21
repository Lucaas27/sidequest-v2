import { defaultPhoneState, sampleListings } from "@app/shared";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, renderRouter, screen } from "expo-router/testing-library";
import { Linking } from "react-native";
import { PHONE_STATE_KEY } from "../../store/phone-state";

// The real app/ folder and the real root layout, so Details opens exactly as on the phone.
const appDir = "./app";
const lantern = sampleListings().find((l) => l.id === "lds-ghosts-lantern-walk");
const indoor = sampleListings().find((l) => l.id === "lds-cellar-room-jazz");

beforeEach(async () => {
  jest.restoreAllMocks();
  await AsyncStorage.clear();
});

async function stored() {
  return JSON.parse((await AsyncStorage.getItem(PHONE_STATE_KEY)) ?? "{}");
}

async function open(id: string, query = "") {
  await renderRouter(appDir, { initialUrl: `/listing/${id}${query}` });
}

test("the lantern walk shows where it comes from, when, the price and the weather", async () => {
  await open("lds-ghosts-lantern-walk");
  expect(await screen.findByRole("header", { name: "Ghosts of Old Leeds lantern walk" })).toBeTruthy();
  expect(screen.getByText("From: Viator")).toBeTruthy();
  expect(screen.getByText("Adults only")).toBeTruthy();
  expect(screen.getByText("Outdoors")).toBeTruthy();
  expect(screen.getByText("Tonight, Fri 18 December")).toBeTruthy();
  expect(screen.getByText("19:30 to 21:00 · about 90 minutes")).toBeTruthy();
  expect(screen.getByText("£14 per adult")).toBeTruthy();
  expect(screen.getByText("Ages 16 and over")).toBeTruthy();
  expect(screen.getByText("Meets outside Leeds Minster")).toBeTruthy();
  expect(screen.getByText("6°C")).toBeTruthy();
  expect(screen.getByText("At 19:30: dry, light wind. Wrap up warm.")).toBeTruthy();
  expect(screen.getByText(/^Follow a lantern-carrying guide/)).toBeTruthy();
});

test("the fee note says booking opens the provider's site", async () => {
  await open("lds-ghosts-lantern-walk");
  expect(
    await screen.findByText(
      "Booking opens Viator’s site. Sidequest may earn a small fee if you book. Your price stays the same.",
    ),
  ).toBeTruthy();
});

test("an indoor listing shows no weather", async () => {
  expect(indoor?.outdoor).toBe(false);
  await open("lds-cellar-room-jazz");
  expect(await screen.findByRole("header", { name: indoor?.title })).toBeTruthy();
  expect(screen.queryByTestId("details-weather")).toBeNull();
  expect(screen.queryByText("Outdoors")).toBeNull();
  expect(screen.queryByText(/°C$/)).toBeNull();
});

test("Book on Viator opens the listing's own page outside the app", async () => {
  const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
  await open("lds-ghosts-lantern-walk");
  await fireEvent.press(await screen.findByRole("button", { name: "Book on Viator" }));
  expect(openURL).toHaveBeenCalledWith(lantern?.bookUrl);
});

test("the heart saves the listing and a second tap unsaves it", async () => {
  await open("lds-ghosts-lantern-walk");
  await fireEvent.press(await screen.findByRole("button", { name: "Save" }));
  expect(await screen.findByRole("button", { name: "Saved" })).toBeTruthy();
  expect((await stored()).savedIds).toEqual(["lds-ghosts-lantern-walk"]);

  await fireEvent.press(screen.getByRole("button", { name: "Saved" }));
  expect(await screen.findByRole("button", { name: "Save" })).toBeTruthy();
  expect((await stored()).savedIds).toEqual([]);
});

test("opening a listing counts it as opened today", async () => {
  await open("lds-ghosts-lantern-walk");
  await screen.findByText("From: Viator");
  await act(async () => {});
  expect((await stored()).openedToday).toEqual({ date: "2026-12-18", ids: ["lds-ghosts-lantern-walk"] });
});

test("an unknown id shows the empty state", async () => {
  await open("no-such-listing");
  expect(await screen.findByRole("header", { name: "This one has gone" })).toBeTruthy();
  expect(screen.getByText("The organiser has taken it down. It may have sold out or been cancelled.")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Find something similar" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Back to saved" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: /^Book on/ })).toBeNull();
  await act(async () => {});
  expect((await stored()).openedToday?.ids ?? []).toEqual([]);
});

test("the developer screen can show the loading and error states", async () => {
  await open("lds-ghosts-lantern-walk", "?state=loading");
  expect(await screen.findByText("Loading details")).toBeTruthy();
  expect(screen.queryByText("From: Viator")).toBeNull();

  await open("lds-ghosts-lantern-walk", "?state=error");
  expect(await screen.findByRole("header", { name: "We couldn’t load this" })).toBeTruthy();
  expect(screen.getByText("Check your connection and try again.")).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("From: Viator")).toBeTruthy();
});

test("with location off, distance is measured from the chosen town's centre (Leeds by default)", async () => {
  await open("lds-ghosts-lantern-walk");
  expect(await screen.findByText("0.9 km from you · 11 minutes on foot")).toBeTruthy();
  expect(screen.queryByText(/271\.6 km/)).toBeNull();
});

test("choosing another town moves the measuring point, and a long walk is left out", async () => {
  await AsyncStorage.setItem(PHONE_STATE_KEY, JSON.stringify({ ...defaultPhoneState(), townSlug: "manchester" }));
  await open("lds-ghosts-lantern-walk");
  expect(await screen.findByText("58.2 km from you")).toBeTruthy();
  expect(screen.queryByText(/minutes on foot/)).toBeNull();
});

test("with a server address, a listing on its way shows Loading details, then opens", async () => {
  process.env.EXPO_PUBLIC_API_URL = "https://api.example.com";
  try {
    const reply = {
      listings: sampleListings(),
      fetchedAt: "2026-12-18T18:00:00+00:00",
      sources: { skiddle: "ok", viator: "ok" },
    };
    let answer: () => void = () => {};
    jest.spyOn(globalThis, "fetch").mockImplementation(
      () =>
        new Promise((resolve) => {
          answer = () => resolve({ ok: true, status: 200, json: async () => reply } as Response);
        }),
    );
    await open("lds-ghosts-lantern-walk");
    expect(await screen.findByText("Loading details")).toBeTruthy();
    await act(async () => answer());
    expect(await screen.findByRole("header", { name: "Ghosts of Old Leeds lantern walk" })).toBeTruthy();
  } finally {
    delete process.env.EXPO_PUBLIC_API_URL;
  }
});
