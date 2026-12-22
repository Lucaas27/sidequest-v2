import { defaultPhoneState, type Listing, type ListingsReply, pickTown, sampleListings } from "@app/shared";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, renderRouter, screen, waitFor, within } from "expo-router/testing-library";
import { Linking } from "react-native";
import { phone } from "../test/notifications.fake";
import { PHONE_STATE_KEY } from "./phone-state";

// The real app/ folder and root layout. Only the phone's notification centre (src/test/notifications.fake.ts) and the
// network are stood in for.
const appDir = "./app";
const jazz = sampleListings().find((l) => l.id === "lds-cellar-room-jazz") as Listing;
// Saturday 18 January 2031, 19:00 UK time (winter, so UTC): always ahead of the test's clock.
const gig: Listing = {
  ...jazz,
  id: "skiddle-gig",
  title: "Evening gig",
  start: "2031-01-18T19:00:00+00:00",
  end: null,
};
const undated: Listing = {
  ...jazz,
  id: "viator-undated",
  title: "Any day tour",
  start: null,
  end: null,
  dateConfirmed: false,
};
const gone: Listing = {
  ...jazz,
  id: "skiddle-gone",
  title: "Last year's gig",
  start: "2020-01-18T19:00:00+00:00",
  end: "2020-01-18T22:00:00+00:00",
};

function serverAnswers(listings: Listing[]) {
  jest.spyOn(globalThis, "fetch").mockImplementation(async () => {
    const reply: ListingsReply = {
      listings,
      fetchedAt: "2031-01-01T12:00:00+00:00",
      sources: { skiddle: "ok", viator: "ok" },
    };
    return { ok: true, status: 200, json: async () => reply } as Response;
  });
}

async function keep(savedIds: string[] = [], reminderHours = 2) {
  const state = { ...pickTown(defaultPhoneState(), "leeds"), savedIds, reminderHours };
  await AsyncStorage.setItem(PHONE_STATE_KEY, JSON.stringify(state));
}

beforeEach(async () => {
  jest.restoreAllMocks();
  await AsyncStorage.clear();
  process.env.EXPO_PUBLIC_API_URL = "https://api.example.com";
  jest.spyOn(console, "warn").mockImplementation(() => {});
  serverAnswers([gig, undated, gone]);
});
afterAll(() => {
  delete process.env.EXPO_PUBLIC_API_URL;
});

const gigReminder = (at: string) => ({ id: "skiddle-gig", at, title: "Evening gig", body: "Starts at 19:00 · 0.8 km" });

test("saving a listing that starts at 19:00 asks once and sets a reminder for 17:00", async () => {
  await keep();
  await renderRouter(appDir, { initialUrl: "/listing/skiddle-gig" });
  expect(await screen.findByRole("header", { name: "Evening gig" })).toBeTruthy();
  expect(phone.asked).toBe(0);
  await fireEvent.press(screen.getByTestId("details-save"));
  await waitFor(() => expect(phone.waiting()).toEqual([gigReminder("2031-01-18T17:00:00.000Z")]));
  expect(phone.asked).toBe(1);
});

test("changing Profile to 1 hour before moves the reminder", async () => {
  phone.permission = "granted";
  await keep(["skiddle-gig"]);
  await renderRouter(appDir, { initialUrl: "/profile" });
  await waitFor(() => expect(phone.waiting()).toEqual([gigReminder("2031-01-18T17:00:00.000Z")]));
  await fireEvent.press(screen.getByRole("button", { name: "Saved reminders, 2 hours before" }));
  const sheet = within(screen.getByTestId("sheet"));
  await fireEvent.press(sheet.getByRole("button", { name: "1 hour before" }));
  await waitFor(() => expect(phone.waiting()).toEqual([gigReminder("2031-01-18T18:00:00.000Z")]));
});

test("unsaving removes the reminder, and past or undated things get none", async () => {
  phone.permission = "granted";
  await keep(["skiddle-gig", "viator-undated", "skiddle-gone"]);
  await renderRouter(appDir, { initialUrl: "/listing/skiddle-gig" });
  await waitFor(() => expect(phone.waiting()).toHaveLength(1));
  await fireEvent.press(await screen.findByTestId("details-save"));
  await waitFor(() => expect(phone.waiting()).toEqual([]));
});

test("reminders from someone else are left alone", async () => {
  phone.permission = "granted";
  phone.scheduled = [{ identifier: "other", content: { title: "Other" }, trigger: { type: "date", date: 0 } }];
  await keep(["skiddle-gig"]);
  await renderRouter(appDir, { initialUrl: "/saved" });
  await waitFor(() => expect(phone.waiting()).toHaveLength(2));
  expect(phone.scheduled.map((r) => r.identifier)).toContain("other");
});

test("nothing is asked or scheduled until something with a start is saved", async () => {
  await keep(["viator-undated"]);
  await renderRouter(appDir, { initialUrl: "/saved" });
  expect(await screen.findByText("Any day tour")).toBeTruthy();
  expect(phone.asked).toBe(0);
  expect(phone.waiting()).toEqual([]);
});

test("tapping a reminder opens that listing's details", async () => {
  phone.permission = "granted";
  await keep(["skiddle-gig"]);
  await renderRouter(appDir, { initialUrl: "/saved" });
  await waitFor(() => expect(phone.waiting()).toHaveLength(1));
  await act(async () => phone.tap(phone.scheduled[0]?.identifier ?? ""));
  expect(await screen.findByRole("header", { name: "Evening gig" })).toBeTruthy();
  expect(screen).toHavePathname("/listing/skiddle-gig");
});

describe("with notifications refused", () => {
  beforeEach(() => {
    phone.permission = "denied";
  });

  test("Profile says reminders are off and opens the phone's settings", async () => {
    const settings = jest.spyOn(Linking, "openSettings").mockResolvedValue(undefined);
    await keep(["skiddle-gig"]);
    await renderRouter(appDir, { initialUrl: "/profile" });
    expect(
      await screen.findByText("Reminders are off. Notifications for Sidequest are turned off on this phone."),
    ).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Open settings" }));
    expect(settings).toHaveBeenCalled();
    expect(phone.waiting()).toEqual([]);
  });

  test("the Saved header says so too", async () => {
    const settings = jest.spyOn(Linking, "openSettings").mockResolvedValue(undefined);
    await keep(["skiddle-gig"]);
    await renderRouter(appDir, { initialUrl: "/saved" });
    expect(await screen.findByText("Evening gig")).toBeTruthy();
    expect(
      screen.getByText("Reminders are off. Notifications for Sidequest are turned off on this phone."),
    ).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Open settings" }));
    expect(settings).toHaveBeenCalled();
  });

  test("with notifications on there is no note", async () => {
    phone.permission = "granted";
    await keep(["skiddle-gig"]);
    await renderRouter(appDir, { initialUrl: "/saved" });
    expect(await screen.findByText("Evening gig")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Open settings" })).toBeNull();
  });
});

test("the developer screen opens Profile and Saved with the reminders-off note", async () => {
  phone.permission = "granted";
  await keep(["skiddle-gig"]);
  await renderRouter(appDir, { initialUrl: "/dev" });
  await fireEvent.press(await screen.findByText("Saved: reminders off"));
  expect(await screen.findByTestId("reminders-off")).toBeTruthy();
  expect(screen).toHavePathname("/saved");
  await renderRouter(appDir, { initialUrl: "/dev" });
  await fireEvent.press(await screen.findByText("Profile: reminders off"));
  expect(await screen.findByTestId("reminders-off")).toBeTruthy();
  expect(screen).toHavePathname("/profile");
});
