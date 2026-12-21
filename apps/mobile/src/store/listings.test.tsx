import {
  type ListingsReply,
  pickTown,
  sampleListings,
  sampleNow,
  sampleTowns,
  toggleSaved,
  toUkDateTime,
  ukTowns,
} from "@app/shared";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import * as Location from "expo-location";
import { useState } from "react";
import { Pressable, Text } from "react-native";
import { ListingsProvider, useListings } from "./listings";
import { LocationProvider } from "./location";
import { PHONE_STATE_KEY, PhoneStateProvider, usePhoneState } from "./phone-state";

// expo-location talks to the phone's GPS, which a test does not have, so its two calls are stood in for here.
jest.mock("expo-location", () => ({
  ...jest.requireActual("expo-location"),
  requestForegroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
}));

function phoneNear(latitude: number, longitude: number) {
  jest
    .mocked(Location.requestForegroundPermissionsAsync)
    .mockResolvedValue({ granted: true, status: "granted" } as Location.LocationPermissionResponse);
  jest
    .mocked(Location.getCurrentPositionAsync)
    .mockResolvedValue({ coords: { latitude, longitude }, timestamp: 0 } as Location.LocationObject);
}

function Probe({ id }: { id: string }) {
  const { listings, towns, town, now, status, refresh, byId, searchArea, saved } = useListings();
  const { update } = usePhoneState();
  const [areaResult, setAreaResult] = useState("not searched");
  const searchBradford = () =>
    searchArea?.({ lat: 53.795, lng: -1.752 }, 2.5).then(
      (found) => setAreaResult(`area: ${found.map((l) => l.title).join(", ")}`),
      () => setAreaResult("area search failed"),
    );
  return (
    <>
      <Text testID="area">{searchArea ? areaResult : "no area search"}</Text>
      <Pressable accessibilityRole="button" onPress={searchBradford}>
        <Text>Search Bradford</Text>
      </Pressable>
      <Text testID="status">{status}</Text>
      <Text testID="town">{town?.name ?? "no town"}</Text>
      <Text testID="counts">{`${listings.length} listings, ${towns.length} towns`}</Text>
      <Text testID="now">{now}</Text>
      <Text testID="found">{byId(id)?.title ?? "not found"}</Text>
      <Text testID="saved">{saved.map((l) => l.title).join(", ") || "nothing saved"}</Text>
      <Pressable accessibilityRole="button" onPress={() => update((s) => toggleSaved(s, id))}>
        <Text>Save or unsave</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={refresh}>
        <Text>Refresh</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => update((s) => pickTown(s, "york"))}>
        <Text>Pick York</Text>
      </Pressable>
    </>
  );
}

const tree = (id: string) => (
  <PhoneStateProvider>
    <LocationProvider>
      <ListingsProvider>
        <Probe id={id} />
      </ListingsProvider>
    </LocationProvider>
  </PhoneStateProvider>
);
const show = (id: string) => render(tree(id));

// The network edge only: a stand-in for the phone's fetch that answers like our server would.
function replyOf(listings = sampleListings()): ListingsReply {
  return { listings, fetchedAt: sampleNow, sources: { skiddle: "ok", viator: "ok" } };
}
function answering(reply: (url: string) => unknown) {
  return jest.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = String(input);
    return { ok: true, status: 200, json: async () => reply(url) } as Response;
  });
}
function offline() {
  return jest.spyOn(globalThis, "fetch").mockImplementation(() => Promise.reject(new Error("network is off")));
}

beforeEach(async () => {
  jest.restoreAllMocks();
  jest.spyOn(console, "warn").mockImplementation(() => {});
  await AsyncStorage.clear();
});

describe("without a server address", () => {
  beforeEach(() => {
    delete process.env.EXPO_PUBLIC_API_URL;
  });

  test("gives the sample Friday in Leeds and goes nowhere", async () => {
    const fetchSpy = offline();
    await show("lds-cellar-room-jazz");
    expect(screen.getByTestId("status")).toHaveTextContent("ready");
    expect(screen.getByTestId("counts")).toHaveTextContent(
      `${sampleListings().length} listings, ${sampleTowns().length} towns`,
    );
    expect(screen.getByTestId("now")).toHaveTextContent(sampleNow);
    expect(screen.getByTestId("town")).toHaveTextContent("Leeds");
    expect(fetchSpy).not.toHaveBeenCalled();
    // Sample data has no area search; the map filters what it already has.
    expect(screen.getByTestId("area")).toHaveTextContent("no area search");
  });

  test("finds a listing by its id, and nothing for an unknown id", async () => {
    const known = sampleListings()[0];
    await show(known.id);
    expect(screen.getByTestId("found")).toHaveTextContent(known.title);
    await screen.rerender(tree("no-such-listing"));
    expect(screen.getByTestId("found")).toHaveTextContent("not found");
  });

  test("refreshing keeps the listings ready", async () => {
    await show("lds-cellar-room-jazz");
    await fireEvent.press(screen.getByRole("button", { name: "Refresh" }));
    expect(screen.getByTestId("status")).toHaveTextContent("ready");
  });
});

describe("with a server address", () => {
  beforeEach(() => {
    process.env.EXPO_PUBLIC_API_URL = "https://api.example.com/";
  });
  afterAll(() => {
    delete process.env.EXPO_PUBLIC_API_URL;
  });

  test("a new phone with location off asks for 25 km around London and shows its listings with today's date", async () => {
    let answer: (() => void) | null = null;
    const fetchSpy = jest.spyOn(globalThis, "fetch").mockImplementation(
      () =>
        new Promise((resolve) => {
          answer = () => resolve({ ok: true, status: 200, json: async () => replyOf() } as Response);
        }),
    );
    await show("lds-cellar-room-jazz");
    expect(screen.getByTestId("status")).toHaveTextContent("loading");
    expect(screen.getByTestId("counts")).toHaveTextContent(`0 listings, ${ukTowns().length} towns`);

    await act(async () => answer?.());
    expect(await screen.findByText("ready")).toBeTruthy();
    expect(screen.getByTestId("counts")).toHaveTextContent(
      `${sampleListings().length} listings, ${ukTowns().length} towns`,
    );
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const london = ukTowns().find((t) => t.slug === "london");
    expect(String(fetchSpy.mock.calls[0]?.[0])).toBe(
      `https://api.example.com/listings?lat=${london?.lat}&lng=${london?.lng}&km=25`,
    );
    expect(screen.getByTestId("town")).toHaveTextContent("London");
    // The real clock, not the sample Friday.
    expect(screen.getByTestId("now").props.children.slice(0, 10)).toBe(toUkDateTime(new Date()).slice(0, 10));
    expect(screen.getByTestId("found")).toHaveTextContent("Late jazz at the Cellar Room");
  });

  test("with the network off after one load, shows the kept listings at once", async () => {
    answering(() => replyOf());
    const first = await show("lds-cellar-room-jazz");
    expect(await screen.findByText("ready")).toBeTruthy();
    await first.unmount();

    jest.restoreAllMocks();
    jest.spyOn(console, "warn").mockImplementation(() => {});
    const fetchSpy = offline();
    await show("lds-cellar-room-jazz");
    expect(await screen.findByText(`${sampleListings().length} listings, ${ukTowns().length} towns`)).toBeTruthy();
    await act(async () => {});
    expect(fetchSpy).toHaveBeenCalled();
    expect(screen.getByTestId("status")).toHaveTextContent("ready");
    expect(screen.getByTestId("found")).toHaveTextContent("Late jazz at the Cellar Room");
  });

  test("with nothing kept and no network, says error, and trying again can recover", async () => {
    offline();
    await show("lds-cellar-room-jazz");
    expect(await screen.findByText("error")).toBeTruthy();
    expect(screen.getByTestId("counts")).toHaveTextContent(`0 listings, ${ukTowns().length} towns`);
    expect(console.warn).toHaveBeenCalled();

    jest.spyOn(globalThis, "fetch").mockRestore();
    answering(() => replyOf());
    await fireEvent.press(screen.getByRole("button", { name: "Refresh" }));
    expect(await screen.findByText("ready")).toBeTruthy();
  });

  test("with location on and no town picked, asks around the phone and shows its nearest town", async () => {
    phoneNear(53.96, -1.07);
    await AsyncStorage.setItem(PHONE_STATE_KEY, JSON.stringify({ useLocation: true }));
    const fetchSpy = answering(() => replyOf());
    await show("lds-cellar-room-jazz");
    expect(await screen.findByText("ready")).toBeTruthy();
    expect(screen.getByTestId("town")).toHaveTextContent("York");
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(String(fetchSpy.mock.calls[0]?.[0])).toBe("https://api.example.com/listings?lat=53.96&lng=-1.07&km=25");
  });

  test("a picked town stays picked after reopening the app, even with location on", async () => {
    answering(() => replyOf());
    const first = await show("lds-cellar-room-jazz");
    expect(await screen.findByText("London")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Pick York" }));
    expect(await screen.findByText("York")).toBeTruthy();
    await first.unmount();

    phoneNear(51.5, -0.12);
    const kept = JSON.parse((await AsyncStorage.getItem(PHONE_STATE_KEY)) ?? "{}");
    await AsyncStorage.setItem(PHONE_STATE_KEY, JSON.stringify({ ...kept, useLocation: true }));
    jest.mocked(globalThis.fetch).mockClear();
    await show("lds-cellar-room-jazz");
    expect(await screen.findByText("ready")).toBeTruthy();
    expect(screen.getByTestId("town")).toHaveTextContent("York");
    const york = ukTowns().find((t) => t.slug === "york");
    expect(String(jest.mocked(globalThis.fetch).mock.calls.at(-1)?.[0])).toContain(`lat=${york?.lat}`);
  });

  test("a reply that is not the listings shape is an error, not a crash", async () => {
    answering(() => ({ listings: "nope" }));
    await show("lds-cellar-room-jazz");
    expect(await screen.findByText("error")).toBeTruthy();
  });

  test("picking another town asks again, and listings seen earlier still open", async () => {
    const leedsJazz = sampleListings().find((l) => l.id === "lds-cellar-room-jazz");
    const fetchSpy = answering((url) => (url.includes("lat=53.959") ? replyOf([]) : replyOf()));
    await show("lds-cellar-room-jazz");
    expect(await screen.findByText("ready")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Pick York" }));
    expect(await screen.findByText(`0 listings, ${ukTowns().length} towns`)).toBeTruthy();
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(String(fetchSpy.mock.calls[1]?.[0])).toContain("lat=53.959");
    expect(screen.getByTestId("found")).toHaveTextContent(leedsJazz?.title ?? "missing");
  });

  test("searching an area asks for that point and size, and its listings then open by id", async () => {
    const bradfordGig = {
      ...sampleListings()[0],
      id: "skiddle-bradford-1",
      title: "Bradford gig",
      lat: 53.795,
      lng: -1.752,
    };
    const fetchSpy = answering((url) => (url.includes("km=2.5") ? replyOf([bradfordGig]) : replyOf()));
    await show("skiddle-bradford-1");
    expect(await screen.findByText("ready")).toBeTruthy();
    expect(screen.getByTestId("found")).toHaveTextContent("not found");

    await fireEvent.press(screen.getByRole("button", { name: "Search Bradford" }));
    expect(await screen.findByText("area: Bradford gig")).toBeTruthy();
    expect(String(fetchSpy.mock.calls.at(-1)?.[0])).toBe(
      "https://api.example.com/listings?lat=53.795&lng=-1.752&km=2.5",
    );
    expect(screen.getByTestId("found")).toHaveTextContent("Bradford gig");
    // The town's own list is left as it was.
    expect(screen.getByTestId("counts")).toHaveTextContent(
      `${sampleListings().length} listings, ${ukTowns().length} towns`,
    );
  });

  test("a failed area search is passed on, and the town's listings stay", async () => {
    answering(() => replyOf());
    await show("lds-cellar-room-jazz");
    expect(await screen.findByText("ready")).toBeTruthy();
    jest.spyOn(globalThis, "fetch").mockRestore();
    offline();
    await fireEvent.press(screen.getByRole("button", { name: "Search Bradford" }));
    expect(await screen.findByText("area search failed")).toBeTruthy();
    expect(screen.getByTestId("status")).toHaveTextContent("ready");
    expect(screen.getByTestId("counts")).toHaveTextContent(
      `${sampleListings().length} listings, ${ukTowns().length} towns`,
    );
  });

  test("a saved listing is kept on the phone, so it still opens after changing town and reopening the app", async () => {
    answering((url) => (url.includes("lat=53.959") ? replyOf([]) : replyOf()));
    const first = await show("lds-cellar-room-jazz");
    expect(await screen.findByText("ready")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Save or unsave" }));
    expect(screen.getByTestId("saved")).toHaveTextContent("Late jazz at the Cellar Room");
    await fireEvent.press(screen.getByRole("button", { name: "Pick York" }));
    expect(await screen.findByText(`0 listings, ${ukTowns().length} towns`)).toBeTruthy();
    await first.unmount();

    // A fresh start in York: the York reply does not hold the jazz night and nothing was seen this session.
    await show("lds-cellar-room-jazz");
    expect(await screen.findByText(`0 listings, ${ukTowns().length} towns`)).toBeTruthy();
    await waitFor(() => expect(screen.getByTestId("found")).toHaveTextContent("Late jazz at the Cellar Room"));
    expect(screen.getByTestId("saved")).toHaveTextContent("Late jazz at the Cellar Room");
  });

  test("unsaving drops the kept copy", async () => {
    answering((url) => (url.includes("lat=53.959") ? replyOf([]) : replyOf()));
    const first = await show("lds-cellar-room-jazz");
    expect(await screen.findByText("ready")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Save or unsave" }));
    await fireEvent.press(screen.getByRole("button", { name: "Pick York" }));
    expect(await screen.findByText(`0 listings, ${ukTowns().length} towns`)).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Save or unsave" }));
    expect(screen.getByTestId("saved")).toHaveTextContent("nothing saved");
    await first.unmount();

    await show("lds-cellar-room-jazz");
    expect(await screen.findByText(`0 listings, ${ukTowns().length} towns`)).toBeTruthy();
    await act(async () => {});
    expect(screen.getByTestId("found")).toHaveTextContent("not found");
    expect(screen.getByTestId("saved")).toHaveTextContent("nothing saved");
  });
});

test("a screen outside the provider is told so", async () => {
  jest.spyOn(console, "error").mockImplementation(() => {});
  await expect(render(<Probe id="x" />)).rejects.toThrow("useListings must be used inside ListingsProvider");
});
