import { defaultPhoneState, type ListingsReply, sampleListings, sampleNow } from "@app/shared";
import { groupListings } from "@app/shared/dev";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, renderRouter, screen, within } from "expo-router/testing-library";
import { Linking } from "react-native";
import { setScreenPreview } from "../../dev/screen-preview";
import { keptAccountKey } from "../../store/account.logic";
import { PHONE_STATE_KEY } from "../../store/phone-state";
import { allOn, server } from "../../test/sign-in-server.fake";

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

// What the phone has kept: details already opened on that UK day, and anything saved.
async function kept(date: string, ids: string[], savedIds: string[] = []) {
  const state = { ...defaultPhoneState(), townPicked: true, savedIds, openedToday: { date, ids } };
  await AsyncStorage.setItem(PHONE_STATE_KEY, JSON.stringify(state));
}

const friday = "2026-12-18";
const others = sampleListings()
  .map((l) => l.id)
  .filter((id) => id !== "lds-ghosts-lantern-walk");

test("on a weekday the 4th new details page asks you to join free, and is not counted", async () => {
  await kept(friday, others.slice(0, 3));
  await open("lds-ghosts-lantern-walk");
  expect(await screen.findByRole("header", { name: "You’ve seen today’s 3 free picks" })).toBeTruthy();
  expect(screen.getByRole("header", { name: "Ghosts of Old Leeds lantern walk" })).toBeTruthy();
  expect(screen.getByText("A free account shows you everything. Picks reset at midnight.")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Back" })).toBeTruthy();
  expect(screen.queryByText("From: Viator")).toBeNull();
  expect(screen.queryByRole("button", { name: /^Book on/ })).toBeNull();
  await act(async () => {});
  expect((await stored()).openedToday).toEqual({ date: friday, ids: others.slice(0, 3) });
});

test("the 3rd new details page opens, and stays open once it is counted", async () => {
  await kept(friday, others.slice(0, 2));
  await open("lds-ghosts-lantern-walk");
  expect(await screen.findByText("From: Viator")).toBeTruthy();
  await act(async () => {});
  expect((await stored()).openedToday.ids).toHaveLength(3);
  expect(screen.getByText("From: Viator")).toBeTruthy();
});

test("with no picks left, one already seen today and a saved one still open", async () => {
  await kept(friday, ["lds-ghosts-lantern-walk", ...others.slice(0, 2)]);
  await open("lds-ghosts-lantern-walk");
  expect(await screen.findByText("From: Viator")).toBeTruthy();

  await kept(friday, others.slice(0, 3), ["lds-ghosts-lantern-walk"]);
  await open("lds-ghosts-lantern-walk");
  expect(await screen.findByText("From: Viator")).toBeTruthy();
});

test("Join free on the locked page opens the sign-in sheet on Profile", async () => {
  await kept(friday, others.slice(0, 3));
  await open("lds-ghosts-lantern-walk");
  await fireEvent.press(await screen.findByRole("button", { name: "Join free" }));
  expect(screen).toHavePathname("/profile");
  expect(within(await screen.findByTestId("sheet")).getByText("Accounts are coming soon")).toBeTruthy();
});

test("the developer screen can show the locked state", async () => {
  await open("lds-ghosts-lantern-walk", "?state=locked");
  expect(await screen.findByRole("header", { name: "You’ve seen today’s 3 free picks" })).toBeTruthy();
  await act(async () => {});
  expect((await stored()).openedToday.ids).toEqual([]);
});

// With a server address the app uses the phone's own clock, so these can pick the day.
describe("with a server address", () => {
  beforeEach(() => {
    process.env.EXPO_PUBLIC_API_URL = "https://api.example.com";
  });
  afterEach(() => {
    delete process.env.EXPO_PUBLIC_API_URL;
    jest.useRealTimers();
  });

  // The sign-in server's answers, plus the listings.
  function serve() {
    const { fetchSpy } = server(allOn);
    const signIn = fetchSpy.getMockImplementation() as typeof fetch;
    const reply: ListingsReply = {
      listings: sampleListings(),
      fetchedAt: "2026-12-18T18:00:00+00:00",
      sources: { skiddle: "ok", viator: "ok" },
    };
    fetchSpy.mockImplementation(async (input, init) =>
      String(input).includes("/listings?") ? new Response(JSON.stringify(reply)) : signIn(input, init),
    );
  }

  async function openAt(now: string) {
    jest.useFakeTimers({ now: new Date(now) });
    await open("lds-ghosts-lantern-walk");
  }

  test("on Saturday the 6th new one opens and the 7th asks you to join free", async () => {
    serve();
    await kept("2026-12-19", others.slice(0, 5));
    await openAt("2026-12-19T09:00:00Z");
    expect(await screen.findByText("From: Viator")).toBeTruthy();

    await kept("2026-12-19", others.slice(0, 6));
    await openAt("2026-12-19T09:00:00Z");
    expect(await screen.findByRole("header", { name: "You’ve seen today’s 6 free picks" })).toBeTruthy();
  });

  test("signed in, every details page opens", async () => {
    serve();
    await kept(friday, others.slice(0, 5));
    const account = { options: allOn, email: "sam@example.com" };
    await AsyncStorage.setItem(keptAccountKey, JSON.stringify(account));
    // The server is not reached for the session, so what the phone kept is used.
    const answers = jest.mocked(globalThis.fetch).getMockImplementation() as typeof fetch;
    jest.mocked(globalThis.fetch).mockImplementation(async (input, init) => {
      if (new Request(input as RequestInfo, init).url.includes("get-session")) throw new TypeError("offline");
      return answers(input, init);
    });
    await openAt("2026-12-18T18:00:00Z");
    expect(await screen.findByText("From: Viator")).toBeTruthy();
    expect(screen.queryByText(/free picks/)).toBeNull();
  });

  test("a locked page left open past midnight opens by itself, as the picks reset", async () => {
    serve();
    await kept("2026-12-21", others.slice(0, 3));
    await openAt("2026-12-21T23:58:30Z");
    expect(await screen.findByRole("header", { name: "You’ve seen today’s 3 free picks" })).toBeTruthy();
    await act(async () => jest.advanceTimersByTime(3 * 60_000));
    expect(await screen.findByText("From: Viator")).toBeTruthy();
  });
});

test("a fake sidequest from a developer preview opens, but is never saved or counted as opened", async () => {
  const listings = groupListings(sampleNow, { lat: 53.7997, lng: -1.5492 });
  await act(async () => setScreenPreview({ name: "group", kind: "listings", listings }));
  try {
    await open("group-jazz");
    expect(await screen.findByRole("header", { name: "Late jazz at the Cellar Room" })).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Save" }));
    const kept = await stored();
    expect(kept.savedIds ?? []).toEqual([]);
    expect(kept.openedToday?.ids ?? []).toEqual([]);
  } finally {
    await act(async () => setScreenPreview(null));
  }
});
