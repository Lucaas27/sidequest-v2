import { type ListingsReply, sampleListings, sampleNow } from "@app/shared";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { fireEvent, renderRouter, screen, waitFor, within } from "expo-router/testing-library";
import { PHONE_STATE_KEY } from "../store/phone-state";
import { keychain } from "../test/secure-store.fake";
import { server } from "../test/sign-in-server.fake";

// The path of a person with a free account, on the real app/ folder and root layout: sign in with the emailed code,
// open more details than the 3 free ones, save one, then find it on a second phone. Only the server is a stand-in.
const appDir = "./app";
const email = "sam@example.com";

beforeEach(async () => {
  jest.restoreAllMocks();
  await AsyncStorage.clear();
  process.env.EXPO_PUBLIC_API_URL = "https://api.example.com";
  // A Friday, when signed-out people get 3 free picks.
  jest.useFakeTimers({ now: new Date(sampleNow) });
});

afterEach(() => {
  delete process.env.EXPO_PUBLIC_API_URL;
  jest.useRealTimers();
});

// The stand-in sign-in server, which also answers /listings with the sample Friday in Leeds.
function serve() {
  const fake = server();
  const signIn = fake.fetchSpy.getMockImplementation() as typeof fetch;
  fake.fetchSpy.mockImplementation(async (input, init) => {
    if (new URL(new Request(input as RequestInfo, init).url).pathname !== "/listings") return signIn(input, init);
    const reply: ListingsReply = {
      listings: sampleListings(),
      fetchedAt: sampleNow,
      sources: { skiddle: "ok", viator: "ok" },
    };
    return { ok: true, status: 200, json: async () => reply } as Response;
  });
  return fake;
}

const sheet = () => within(screen.getByTestId("sheet"));
const tab = (name: string) => fireEvent.press(screen.getByTestId(`tab-${name}`));

// Starts the app on a phone that has never had it, with Leeds picked.
async function openOnNewPhone() {
  await AsyncStorage.clear();
  keychain.reset();
  await AsyncStorage.setItem(PHONE_STATE_KEY, JSON.stringify({ townSlug: "leeds", townPicked: true }));
  await renderRouter(appDir, { initialUrl: "/" });
  await screen.findAllByTestId("listing-card-open");
}

async function signInOnProfile() {
  await tab("profile");
  await fireEvent.press(await screen.findByRole("button", { name: "Sign in or join free" }));
  await fireEvent.changeText(await sheet().findByLabelText("Email"), email);
  await fireEvent.press(sheet().getByRole("button", { name: "Email me a link" }));
  await fireEvent.changeText(await sheet().findByLabelText("6-digit code"), "123456");
  await fireEvent.press(sheet().getByRole("button", { name: "Sign in" }));
  await fireEvent.press(await sheet().findByRole("button", { name: "Done" }));
  expect(await screen.findByText(`Signed in as ${email}`)).toBeTruthy();
}

// expo-router's screen has getPathname, but its types leave it out.
const pathname = () => (screen as unknown as { getPathname: () => string }).getPathname();

// Opens the nth card on Explore and gives the title of the full details page.
async function openCard(n: number) {
  await fireEvent.press(screen.getAllByTestId("listing-card-open")[n]);
  expect(await screen.findByText(/^From: (Skiddle|Viator)$/)).toBeTruthy();
  expect(screen.queryByText(/free picks/)).toBeNull();
  return pathname();
}

test("sign in with the code, open 4 details pages, save one and find it on another phone", async () => {
  const { states } = serve();
  await openOnNewPhone();
  await signInOnProfile();

  await tab("index");
  const opened = new Set<string>();
  for (const n of [0, 1, 2]) {
    opened.add(await openCard(n));
    await fireEvent.press(screen.getByRole("button", { name: "Back" }));
    await waitFor(() => expect(screen).toHavePathname("/"));
  }
  const fourth = await openCard(3);
  opened.add(fourth);
  expect(opened.size).toBe(4);

  // The save reaches the account a moment later.
  const id = fourth.replace("/listing/", "");
  await fireEvent.press(screen.getByTestId("details-save"));
  await waitFor(() => expect(states.get(email)?.savedIds).toEqual([id]), { timeout: 5000 });
  await screen.unmount();

  // Another phone, with nothing saved on it, shows it once the same person signs in.
  await openOnNewPhone();
  await tab("saved");
  expect(screen.queryByTestId("saved-card")).toBeNull();
  await signInOnProfile();
  await tab("saved");
  const title = sampleListings().find((l) => l.id === id)?.title ?? "";
  expect(within(await screen.findByTestId("saved-card")).getByText(title)).toBeTruthy();
}, 60_000);
