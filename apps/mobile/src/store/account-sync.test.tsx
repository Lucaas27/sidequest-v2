import {
  accountStateFromPhone,
  defaultPhoneState,
  type Listing,
  type PhoneState,
  sampleListings,
  setReminderHours,
  toggleSaved,
} from "@app/shared";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { AppState } from "react-native";
import { keychain } from "../test/secure-store.fake";
import { offline, server } from "../test/sign-in-server.fake";
import { AccountProvider, useAccount } from "./account";
import { AccountSync, sendAfterMs } from "./account-sync";
import { ListingsProvider, useListings } from "./listings";
import { savedListingsKey } from "./listings.logic";
import { LocationProvider } from "./location";
import { PHONE_STATE_KEY, PhoneStateProvider, usePhoneState } from "./phone-state";

const [a, b, c] = sampleListings();
const sam = "sam@example.com";

const wrapper = ({ children }: { children: ReactNode }) => (
  <PhoneStateProvider>
    <AccountProvider>
      <LocationProvider>
        <ListingsProvider>
          <AccountSync />
          {children}
        </ListingsProvider>
      </LocationProvider>
    </AccountProvider>
  </PhoneStateProvider>
);

let appState: ((state: "active" | "background") => void)[] = [];
const move = (state: "active" | "background") => act(async () => appState.forEach((listen) => void listen(state)));

async function openApp() {
  const view = await renderHook(() => ({ phone: usePhoneState(), listings: useListings(), account: useAccount() }), {
    wrapper,
  });
  await waitFor(() => expect(view.result.current.account.checked).toBe(true));
  await waitFor(() => expect(view.result.current.listings.savedReady).toBe(true));
  return view;
}
type App = Awaited<ReturnType<typeof openApp>>;

const savedOn = (app: App) => app.result.current.phone.state.savedIds;
const change = (app: App, by: (s: PhoneState) => PhoneState) => act(async () => app.result.current.phone.update(by));

async function signIn(app: App, email = sam) {
  await act(async () => {
    await app.result.current.account.sendLink(email);
    await app.result.current.account.signInWithCode(email, "123456");
  });
  expect(app.result.current.account.status).toBe("signed-in");
}

// A phone with nothing of the app on it but these saved things.
async function newPhone(saved: Listing[] = [], over: Partial<PhoneState> = {}) {
  await AsyncStorage.clear();
  keychain.reset();
  await AsyncStorage.setItem(
    PHONE_STATE_KEY,
    JSON.stringify({ ...defaultPhoneState(), savedIds: saved.map((l) => l.id), ...over }),
  );
  await AsyncStorage.setItem(savedListingsKey, JSON.stringify(saved));
}

const copyOf = (saved: Listing[], over: Partial<PhoneState> = {}, at = "2026-12-18T10:00:00.000Z") =>
  accountStateFromPhone({ ...defaultPhoneState(), savedIds: saved.map((l) => l.id), ...over }, saved, at);

const wait = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));

beforeEach(async () => {
  jest.useFakeTimers();
  jest.restoreAllMocks();
  jest.spyOn(console, "warn").mockImplementation(() => {});
  appState = [];
  jest.spyOn(AppState, "addEventListener").mockImplementation((_type, listener) => {
    const listen = listener as (state: string) => void;
    appState.push(listen);
    const remove = () => {
      appState = appState.filter((l) => l !== listen);
    };
    return { remove } as never;
  });
  process.env.EXPO_PUBLIC_API_URL = "https://api.example.com/";
  await newPhone();
});
afterEach(() => {
  jest.useRealTimers();
  delete process.env.EXPO_PUBLIC_API_URL;
});

test("signing in on a second phone shows what the first saved, and keeps its own", async () => {
  const { states } = server();
  await newPhone([a, b], { reminderHours: 4 });
  const first = await openApp();
  await signIn(first);
  await waitFor(() => expect(states.get(sam)?.savedIds).toEqual([a.id, b.id]));
  await first.unmount();

  await newPhone([c]);
  const second = await openApp();
  await signIn(second);
  await waitFor(() => expect(savedOn(second)).toEqual([c.id, a.id, b.id]));
  // The copies came along, so Saved and Details can show them though no listings reply ever held them.
  expect(second.result.current.listings.saved.map((l) => l.title)).toEqual([c.title, a.title, b.title]);
  expect(second.result.current.listings.byId(a.id)?.title).toBe(a.title);
  expect(second.result.current.phone.state.reminderHours).toBe(4);
  await waitFor(() => expect(states.get(sam)?.savedIds).toEqual([c.id, a.id, b.id]));
});

test("a change is sent a short while later, once for several quick changes", async () => {
  const { asked, states } = server();
  states.set(sam, copyOf([a]));
  const app = await openApp();
  await signIn(app);
  await waitFor(() => expect(savedOn(app)).toEqual([a.id]));
  await wait(sendAfterMs * 2);
  const puts = () => asked.filter((r) => r.method === "PUT").length;
  expect(puts()).toBe(0);

  await change(app, (s) => toggleSaved(s, b.id));
  await change(app, (s) => setReminderHours(s, 1));
  expect(puts()).toBe(0);
  await wait(sendAfterMs * 2);
  expect(puts()).toBe(1);
  expect(states.get(sam)).toMatchObject({ savedIds: [a.id, b.id], reminderHours: 1 });
});

test("something unsaved stays unsaved, here and in the account", async () => {
  const { states } = server();
  states.set(sam, copyOf([a, b]));
  const app = await openApp();
  await signIn(app);
  await waitFor(() => expect(savedOn(app)).toEqual([a.id, b.id]));
  await wait(0);
  await change(app, (s) => toggleSaved(s, a.id));
  await wait(sendAfterMs * 2);
  await move("active");
  expect(savedOn(app)).toEqual([b.id]);
  expect(states.get(sam)?.savedIds).toEqual([b.id]);
});

test("coming back to the app picks up what another phone changed", async () => {
  const { states } = server();
  const app = await openApp();
  await signIn(app);
  await waitFor(() => expect(states.has(sam)).toBe(true));
  await wait(0);
  states.set(sam, copyOf([c], { weeklyEmail: false }));
  await move("active");
  await waitFor(() => expect(savedOn(app)).toEqual([c.id]));
  expect(app.result.current.phone.state.weeklyEmail).toBe(false);
});

test("leaving the app straight after a change sends it at once", async () => {
  const { states } = server();
  const app = await openApp();
  await signIn(app);
  await waitFor(() => expect(states.has(sam)).toBe(true));
  await wait(0);
  await change(app, (s) => toggleSaved(s, a.id));
  await move("background");
  await waitFor(() => expect(states.get(sam)?.savedIds).toEqual([a.id]));
});

test("with the network off the app keeps working, and the next change sends everything", async () => {
  const { fetchSpy, states } = server();
  const online = fetchSpy.getMockImplementation() as typeof fetch;
  states.set(sam, copyOf([a, b]));
  const app = await openApp();
  await signIn(app);
  await waitFor(() => expect(savedOn(app)).toEqual([a.id, b.id]));
  await wait(0);

  offline();
  await change(app, (s) => toggleSaved(s, c.id));
  await change(app, (s) => toggleSaved(s, a.id));
  await wait(sendAfterMs * 2);
  await move("active");
  expect(savedOn(app)).toEqual([b.id, c.id]);
  expect(states.get(sam)?.savedIds).toEqual([a.id, b.id]);

  jest.spyOn(globalThis, "fetch").mockImplementation(online);
  await change(app, (s) => setReminderHours(s, 1));
  await wait(sendAfterMs * 2);
  expect(states.get(sam)).toMatchObject({ savedIds: [b.id, c.id], reminderHours: 1 });
});

test("changes made offline are sent the next time the app opens", async () => {
  const { fetchSpy, states } = server();
  const online = fetchSpy.getMockImplementation() as typeof fetch;
  states.set(sam, copyOf([a, b]));
  const app = await openApp();
  await signIn(app);
  await waitFor(() => expect(savedOn(app)).toEqual([a.id, b.id]));
  await wait(0);
  offline();
  await change(app, (s) => setReminderHours(toggleSaved(s, a.id), 4));
  await wait(sendAfterMs * 2);
  await app.unmount();

  jest.spyOn(globalThis, "fetch").mockImplementation(online);
  const again = await openApp();
  await waitFor(() => expect(states.get(sam)).toMatchObject({ savedIds: [b.id], reminderHours: 4 }));
  expect(savedOn(again)).toEqual([b.id]);
});

test("an answer that is not an account copy changes nothing on either side", async () => {
  const { fetchSpy, asked } = server();
  const answer = fetchSpy.getMockImplementation() as typeof fetch;
  await newPhone([a]);
  const app = await openApp();
  fetchSpy.mockImplementation(async (input, init) => {
    const reply = await answer(input, init);
    return new URL(new Request(input as RequestInfo, init).url).pathname === "/account/state"
      ? new Response(JSON.stringify({ hello: 1 }), { status: 200 })
      : reply;
  });
  await signIn(app);
  await wait(sendAfterMs * 2);
  expect(asked.some((r) => r.method === "GET" && r.path === "/account/state")).toBe(true);
  expect(asked.some((r) => r.method === "PUT")).toBe(false);
  expect(savedOn(app)).toEqual([a.id]);
});

test("an answer that comes after signing out is dropped", async () => {
  const { fetchSpy, states, asked } = server();
  const answer = fetchSpy.getMockImplementation() as typeof fetch;
  states.set(sam, copyOf([a]));
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  fetchSpy.mockImplementation(async (input, init) => {
    const reply = await answer(input, init);
    if (reply.ok && new URL(new Request(input as RequestInfo, init).url).pathname === "/account/state") await held;
    return reply;
  });
  const app = await openApp();
  await signIn(app);
  await waitFor(() => expect(asked.some((r) => r.path === "/account/state")).toBe(true));
  await act(async () => void (await app.result.current.account.signOut()));
  await act(async () => release());
  await wait(sendAfterMs * 2);
  expect(savedOn(app)).toEqual([]);
  expect(asked.some((r) => r.method === "PUT")).toBe(false);
});

test("signed out, nothing is asked or sent", async () => {
  const { asked } = server();
  const app = await openApp();
  await change(app, (s) => toggleSaved(s, a.id));
  await wait(sendAfterMs * 2);
  await move("active");
  expect(asked.some((r) => r.path === "/account/state")).toBe(false);
});
