import {
  appListingUrl,
  defaultPhoneState,
  type Listing,
  type ListingsReply,
  sampleListings,
  ukTowns,
} from "@app/shared";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { extractExpoPathFromURL } from "expo-router/build/fork/extractPathFromURL";
import { act, fireEvent, renderRouter, screen, waitFor } from "expo-router/testing-library";
import { PHONE_STATE_KEY } from "../../store/phone-state";
import { allOn, server } from "../../test/sign-in-server.fake";

// Details opened from a link outside the app, on the real app/ folder and root layout. The phone's own town is
// Manchester; the picks the links point to are in Leeds.
const appDir = "./app";
const sample = sampleListings()[0] as Listing;
const pick: Listing = { ...sample, id: "skiddle-101", source: "skiddle", title: "Leeds pick" };
const second: Listing = { ...pick, id: "skiddle-102", title: "Second Leeds pick" };
const nearby: Listing = { ...pick, id: "skiddle-201", title: "Manchester gig", lat: 53.4808, lng: -2.2426 };
// renderRouter takes a path, so the address is read by the same expo-router code that reads a link on the phone.
const link = (id: string, town = "leeds") => `/${extractExpoPathFromURL([], appListingUrl("sidequest-v2", id, town))}`;

type Answer = { listings: Listing[]; sources?: ListingsReply["sources"] } | "offline" | Promise<Listing[]>;
let answers: Record<"leeds" | "manchester", Answer>;
let fetchSpy: ReturnType<typeof server>["fetchSpy"];

const centre = (slug: string) => {
  const town = ukTowns().find((t) => t.slug === slug);
  return `lat=${town?.lat}&lng=${town?.lng}&km=25`;
};
const allAsks = () => fetchSpy.mock.calls.map(([input]) => String(input)).filter((url) => url.includes("/listings?"));
const asksFor = (slug: string) => allAsks().filter((url) => url.endsWith(centre(slug)));

beforeEach(async () => {
  jest.restoreAllMocks();
  // Explore shows only what is still to come, so the day is fixed to the sample Friday.
  jest.useFakeTimers({ now: new Date("2026-12-18T18:00:00Z") });
  jest.spyOn(console, "warn").mockImplementation(() => {});
  process.env.EXPO_PUBLIC_API_URL = "https://api.example.com";
  await AsyncStorage.clear();
  await AsyncStorage.setItem(
    PHONE_STATE_KEY,
    JSON.stringify({ ...defaultPhoneState(), townSlug: "manchester", townPicked: true }),
  );
  answers = { leeds: { listings: [pick, second] }, manchester: { listings: [nearby] } };
  // The sign-in server's answers, plus the listings by town.
  fetchSpy = server(allOn).fetchSpy;
  const signIn = fetchSpy.getMockImplementation() as typeof fetch;
  fetchSpy.mockImplementation(async (input, init) => {
    const url = String(input);
    if (!url.includes("/listings?")) return signIn(input, init);
    const answer = answers[url.endsWith(centre("leeds")) ? "leeds" : "manchester"];
    if (answer === "offline") throw new TypeError("no network");
    const { listings, sources = { skiddle: "ok", viator: "ok" } } =
      answer instanceof Promise ? { listings: await answer } : answer;
    const reply: ListingsReply = { listings, sources, fetchedAt: "2026-12-18T18:00:00+00:00" };
    return new Response(JSON.stringify(reply));
  });
});
afterEach(() => {
  jest.useRealTimers();
  delete process.env.EXPO_PUBLIC_API_URL;
});

const open = (initialUrl: string) => renderRouter(appDir, { initialUrl });
const title = (name: string) => screen.findByRole("header", { name });
const settle = () => act(async () => {});
const stored = async () => JSON.parse((await AsyncStorage.getItem(PHONE_STATE_KEY)) ?? "{}");
function held() {
  let release: (listings: Listing[]) => void = () => {};
  const answer = new Promise<Listing[]>((resolve) => {
    release = resolve;
  });
  return { answer, release: (listings: Listing[]) => act(async () => release(listings)) };
}

test("a pick outside the phone's own listings opens after one extra ask, and Back leads to Explore", async () => {
  await open(link(pick.id));
  expect(await title("Leeds pick")).toBeTruthy();
  await settle();
  expect(asksFor("leeds")).toHaveLength(1);
  expect(asksFor("manchester")).toHaveLength(1);
  expect(allAsks()).toHaveLength(2);
  // It counts towards the daily limit like any other, and the chosen town is untouched.
  expect((await stored()).openedToday.ids).toEqual([pick.id]);
  expect((await stored()).townSlug).toBe("manchester");

  await fireEvent.press(screen.getByRole("button", { name: "Back" }));
  expect(screen).toHavePathname("/");
  expect((await screen.findAllByText("Manchester gig"))[0]).toBeTruthy();
  expect(screen.queryByText("Leeds pick")).toBeNull();
});

test("the pick opens without waiting for the phone's own list, and shows loading until then", async () => {
  const own = held();
  const town = held();
  answers = { leeds: town.answer, manchester: own.answer };
  await open(link(pick.id));
  expect(await screen.findByText("Loading details")).toBeTruthy();
  await waitFor(() => expect(asksFor("leeds")).toHaveLength(1));
  // The phone's own list arriving first does not mean the pick has gone.
  await own.release([nearby]);
  expect(screen.getByText("Loading details")).toBeTruthy();
  await town.release([pick]);
  expect(await title("Leeds pick")).toBeTruthy();
});

test("a pick that has gone says so, even when the phone's own list failed", async () => {
  answers = { leeds: { listings: [second] }, manchester: "offline" };
  await open(link(pick.id));
  expect(await title("This one has gone")).toBeTruthy();
  await settle();
  expect(asksFor("leeds")).toHaveLength(1);
  expect((await stored()).townSlug).toBe("manchester");
});

test("with no network it says so, and Try again opens the pick once the network is back", async () => {
  answers = { leeds: "offline", manchester: "offline" };
  await open(link(pick.id));
  expect(await title("We couldn’t load this")).toBeTruthy();
  await settle();
  expect(asksFor("leeds")).toHaveLength(1);

  // Still no network: the error comes back.
  await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
  expect(await title("We couldn’t load this")).toBeTruthy();
  expect(asksFor("leeds")).toHaveLength(2);

  answers = { leeds: { listings: [pick] }, manchester: { listings: [nearby] } };
  await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
  expect(await title("Leeds pick")).toBeTruthy();
  expect(asksFor("leeds")).toHaveLength(3);
  expect(asksFor("manchester")).toHaveLength(3);
  expect((await stored()).townSlug).toBe("manchester");
});

test("when the pick's own source failed it is an error, not gone; another source failing does not matter", async () => {
  answers.leeds = { listings: [], sources: { skiddle: "failed", viator: "ok" } };
  await open(link(pick.id));
  expect(await title("We couldn’t load this")).toBeTruthy();

  await open(link("viator-9P1"));
  expect(await title("This one has gone")).toBeTruthy();
});

test("an unknown town, or no town, makes no extra ask and the phone's own list decides", async () => {
  for (const url of [link(pick.id, "atlantis"), `/listing/${pick.id}`]) {
    fetchSpy.mockClear();
    await open(url);
    expect(await title("This one has gone")).toBeTruthy();
    await settle();
    expect(allAsks()).toHaveLength(1);
    expect(asksFor("manchester")).toHaveLength(1);
  }
});

test("moving to another pick ignores the late answer about the first one", async () => {
  const first = held();
  answers.leeds = first.answer;
  await open(link(pick.id));
  await waitFor(() => expect(asksFor("leeds")).toHaveLength(1));

  const next = held();
  answers.leeds = next.answer;
  await act(async () => router.setParams({ id: second.id }));
  await waitFor(() => expect(asksFor("leeds")).toHaveLength(2));
  // The first answer does not hold the second pick, which must not read as gone.
  await first.release([]);
  expect(screen.getByText("Loading details")).toBeTruthy();
  await next.release([second]);
  expect(await title("Second Leeds pick")).toBeTruthy();
});

test("an answer after the page has closed changes nothing on screen", async () => {
  const late = held();
  answers.leeds = late.answer;
  await open("/");
  expect((await screen.findAllByText("Manchester gig"))[0]).toBeTruthy();
  await act(async () => router.push(`/listing/${pick.id}?town=leeds`));
  await waitFor(() => expect(asksFor("leeds")).toHaveLength(1));
  await act(async () => router.back());
  await late.release([pick]);
  expect(screen).toHavePathname("/");
  expect(screen.queryByText("Leeds pick")).toBeNull();
  expect((await stored()).openedToday?.ids ?? []).toEqual([]);
});

test("with sample data the town in a link is not asked about", async () => {
  delete process.env.EXPO_PUBLIC_API_URL;
  await open(link("lds-ghosts-lantern-walk"));
  expect(await title("Ghosts of Old Leeds lantern walk")).toBeTruthy();
  await open(link("no-such-listing"));
  expect(await title("This one has gone")).toBeTruthy();
  expect(allAsks()).toHaveLength(0);
});
