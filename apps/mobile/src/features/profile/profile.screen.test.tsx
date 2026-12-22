import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { act, fireEvent, renderRouter, screen, waitFor, within } from "expo-router/testing-library";
import { AppState, type AppStateStatus, Linking } from "react-native";
import { sendLink, signInWithCode } from "../../auth/auth";
import { PHONE_STATE_KEY } from "../../store/phone-state";
import { provider } from "../../test/provider-sign-in.fake";
import { allOn, offline, server } from "../../test/sign-in-server.fake";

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

const deletes = (asked: { method: string; path: string }[]) => asked.filter((a) => a.method === "DELETE");

async function joinPanel() {
  expect(await screen.findByRole("button", { name: "Sign in or join free" })).toBeTruthy();
  expect(screen.getByRole("header", { name: "Make Sidequest yours" })).toBeTruthy();
  expect(screen.queryByText(/Signed in as/)).toBeNull();
  expect(screen.queryByRole("button", { name: "Sign out" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Delete my account" })).toBeNull();
  expect(screen.queryByTestId("sheet")).toBeNull();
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

test("signed out, the weekly email is off whatever the phone kept, and tapping it opens the sign-in sheet", async () => {
  const { asked } = server();
  await AsyncStorage.setItem(PHONE_STATE_KEY, JSON.stringify({ weeklyEmail: true, townSlug: "leeds" }));
  await openProfile();
  const toggle = () => screen.getByRole("switch", { name: "Weekly email" });
  expect(toggle().props.value).toBe(false);
  expect(screen.getByText("Picks for your town every Thursday. Needs a free account.")).toBeTruthy();
  await fireEvent(toggle(), "valueChange", true);
  const sheet = within(screen.getByTestId("sheet"));
  expect(await sheet.findByRole("header", { name: "Sign in or join free" })).toBeTruthy();
  await fireEvent.press(sheet.getByRole("button", { name: "Close" }));
  expect(toggle().props.value).toBe(false);
  expect(asked.some((a) => a.path === "/account/weekly-email")).toBe(false);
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

describe("signing in with an emailed code", () => {
  const sheet = () => within(screen.getByTestId("sheet"));
  const press = (name: string) => fireEvent.press(sheet().getByRole("button", { name }));

  // Opens the sheet once the server has said accounts are on.
  async function openSignIn() {
    await openProfile();
    await fireEvent.press(screen.getByRole("button", { name: "Sign in or join free" }));
    await sheet().findByRole("header", { name: "Sign in or join free" });
  }

  async function askForCode(email = "sam@example.com") {
    await fireEvent.changeText(sheet().getByLabelText("Email"), email);
    await press("Email me a link");
  }

  async function reachCode() {
    await openSignIn();
    await askForCode();
    await sheet().findByRole("header", { name: "Check your email" });
  }

  test("typing an email and tapping Email me a link shows Check your email", async () => {
    const { asked } = server();
    await openSignIn();
    await askForCode(" sam@example.com ");
    expect(await sheet().findByRole("header", { name: "Check your email" })).toBeTruthy();
    expect(sheet().getByText(/sam@example\.com/)).toBeTruthy();
    expect(asked.find((a) => a.path.endsWith("/send-verification-otp"))?.body).toEqual({
      email: "sam@example.com",
      type: "sign-in",
    });
  });

  test("the right code signs in", async () => {
    const { sessions } = server();
    await reachCode();
    await fireEvent.changeText(sheet().getByLabelText("6-digit code"), "123456");
    await press("Sign in");
    expect(await sheet().findByRole("header", { name: "You’re signed in" })).toBeTruthy();
    expect(sheet().getByText(/sam@example\.com/)).toBeTruthy();
    expect([...sessions.values()]).toEqual(["sam@example.com"]);
    await press("Done");
    expect(screen.queryByTestId("sheet")).toBeNull();
  });

  test("a wrong code says so, and the right one still works after it", async () => {
    server();
    await reachCode();
    await fireEvent.changeText(sheet().getByLabelText("6-digit code"), "000000");
    await press("Sign in");
    expect(await sheet().findByText(/That code didn’t work/)).toBeTruthy();
    await fireEvent.changeText(sheet().getByLabelText("6-digit code"), "123456");
    expect(sheet().queryByText(/That code didn’t work/)).toBeNull();
    await press("Sign in");
    expect(await sheet().findByRole("header", { name: "You’re signed in" })).toBeTruthy();
  });

  // The answers the real server gives: its limit on requests from one place, and a code with no tries left.
  const answers = (reply: () => Response) => server().fetchSpy.mockImplementation(async () => reply());
  const limited = () =>
    new Response(JSON.stringify({ message: "Too many requests. Please try again later." }), {
      status: 429,
      headers: { "content-type": "application/json", "x-retry-after": "600" },
    });

  test("asking for too many emails says to wait, and keeps the address", async () => {
    server();
    await openSignIn();
    answers(limited);
    await askForCode();
    expect(await sheet().findByText("Too many tries. Wait 10 minutes and try again.")).toBeTruthy();
    expect(sheet().getByLabelText("Email").props.value).toBe("sam@example.com");
  });

  test("asking for more emails than one day allows says to try tomorrow, not in 10 minutes", async () => {
    server();
    await openSignIn();
    answers(
      () =>
        new Response(JSON.stringify({ code: "TOO_MANY_EMAILS_TODAY", message: "Too many sign-in emails today." }), {
          status: 429,
          headers: { "content-type": "application/json" },
        }),
    );
    await askForCode();
    expect(await sheet().findByText("Too many sign-in emails today. Try again tomorrow.")).toBeTruthy();
    expect(sheet().queryByText(/10 minutes/)).toBeNull();
    expect(sheet().getByLabelText("Email").props.value).toBe("sam@example.com");
  });

  test.each([
    ["too many tries from one place says to wait", limited, "Too many tries. Wait 10 minutes and try again."],
    [
      "a code with no tries left says to get a new one",
      () =>
        new Response(JSON.stringify({ code: "TOO_MANY_ATTEMPTS", message: "Too many attempts" }), {
          status: 403,
          headers: { "content-type": "application/json" },
        }),
      "Too many tries. Get a new code and try again.",
    ],
  ])("at the code, %s", async (_name, reply, words) => {
    server();
    await reachCode();
    answers(reply);
    await fireEvent.changeText(sheet().getByLabelText("6-digit code"), "123456");
    await press("Sign in");
    expect(await sheet().findByText(words)).toBeTruthy();
  });

  test("a code that is too short is not sent", async () => {
    const { asked } = server();
    await reachCode();
    await fireEvent.changeText(sheet().getByLabelText("6-digit code"), "123");
    await press("Sign in");
    expect(sheet().getByText("Type all 6 digits of the code.")).toBeTruthy();
    expect(asked.some((a) => a.path === "/api/auth/sign-in/email-otp")).toBe(false);
  });

  test("a bad email says so and nothing is sent", async () => {
    const { asked } = server();
    await openSignIn();
    await askForCode("sam@example");
    expect(sheet().getByText("That doesn’t look like an email address. Check it and try again.")).toBeTruthy();
    expect(asked.some((a) => a.path.endsWith("/send-verification-otp"))).toBe(false);
  });

  test("no network says so at both steps and keeps what was typed", async () => {
    server();
    await openSignIn();
    offline();
    await askForCode();
    expect(await sheet().findByText(/You’re offline/)).toBeTruthy();
    expect(sheet().getByLabelText("Email").props.value).toBe("sam@example.com");
    server();
    await press("Email me a link");
    await sheet().findByRole("header", { name: "Check your email" });
    offline();
    await fireEvent.changeText(sheet().getByLabelText("6-digit code"), "123456");
    await press("Sign in");
    expect(await sheet().findByText(/You’re offline/)).toBeTruthy();
    expect(sheet().getByLabelText("6-digit code").props.value).toBe("123456");
  });

  test("a second tap while the email is being sent does not send another", async () => {
    const { asked } = server();
    await openSignIn();
    await fireEvent.changeText(sheet().getByLabelText("Email"), "sam@example.com");
    const button = sheet().getByRole("button", { name: "Email me a link" });
    await act(async () => {
      button.props.onClick?.();
      button.props.onClick?.();
    });
    await sheet().findByRole("header", { name: "Check your email" });
    expect(asked.filter((a) => a.path.endsWith("/send-verification-otp"))).toHaveLength(1);
  });

  test("from Check your email you can go back to change the address", async () => {
    server();
    await reachCode();
    await press("Change email or get a new code");
    expect(sheet().getByRole("header", { name: "Sign in or join free" })).toBeTruthy();
    expect(sheet().getByLabelText("Email").props.value).toBe("sam@example.com");
  });

  test("an email still being sent when the sheet is closed does not move the next one on", async () => {
    const { fetchSpy } = server();
    await openSignIn();
    const answer = fetchSpy.getMockImplementation() as typeof fetch;
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    fetchSpy.mockImplementation(async (input, init) => {
      await held;
      return answer(input, init);
    });
    await askForCode();
    expect(sheet().getByRole("button", { name: "Sending…" })).toBeTruthy();
    await press("Close");
    await fireEvent.press(screen.getByRole("button", { name: "Sign in or join free" }));
    await act(async () => release());
    await act(async () => {});
    expect(sheet().getByRole("header", { name: "Sign in or join free" })).toBeTruthy();
  });

  test.each([
    { enabled: false, email: false },
    { enabled: true, email: false },
  ])("with $enabled/$email for accounts and email, the sheet says accounts are coming soon", async (on) => {
    const { asked } = server({ ...on, apple: false, google: false });
    await openProfile();
    await act(async () => {});
    expect(asked.some((a) => a.path === "/sign-in/options")).toBe(true);
    await fireEvent.press(screen.getByRole("button", { name: "Sign in or join free" }));
    expect(sheet().getByRole("header", { name: "Accounts are coming soon" })).toBeTruthy();
    expect(sheet().queryByLabelText("Email")).toBeNull();
  });

  test("the developer screen opens each state of the sheet, and closing it leaves Profile", async () => {
    const states = [
      ["email", "Sign in or join free", null],
      ["check your email", "Check your email", null],
      ["wrong code", "Check your email", /That code didn’t work/],
      ["no network", "Sign in or join free", /You’re offline/],
      ["coming soon", "Accounts are coming soon", null],
      ["Apple and Google", "Sign in or join free", null],
      ["Apple did not work", "Sign in or join free", /We couldn’t sign you in/],
    ] as const;
    await renderRouter(appDir, { initialUrl: "/dev" });
    for (const [label, title, error] of states) {
      await fireEvent.press(await screen.findByText(`Profile sign-in: ${label}`));
      expect(await screen.findByTestId("sheet")).toBeTruthy();
      expect(sheet().getByRole("header", { name: title })).toBeTruthy();
      if (error) expect(sheet().getByText(error)).toBeTruthy();
      await press("Close");
      expect(screen.queryByTestId("sheet")).toBeNull();
      await act(() => router.navigate("/dev"));
    }
  });
});

describe("signing in with Apple or Google", () => {
  const both = { ...allOn, apple: true, google: true };
  const sheet = () => within(screen.getByTestId("sheet"));
  const press = (name: string) => fireEvent.press(sheet().getByRole("button", { name }));
  const names = ["Continue with Apple", "Continue with Google"] as const;
  const ways = [
    ["apple", "Continue with Apple"],
    ["google", "Continue with Google"],
  ] as const;

  beforeEach(() => {
    process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID = "1234-abc.apps.googleusercontent.com";
  });
  afterEach(() => {
    delete process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
  });

  async function openSignIn(options = both) {
    const fake = server(options);
    await openProfile();
    await fireEvent.press(screen.getByRole("button", { name: "Sign in or join free" }));
    await sheet().findByRole("header", { name: "Sign in or join free" });
    return fake;
  }

  test("with both off on the server, neither button shows", async () => {
    await openSignIn(allOn);
    for (const name of names) expect(sheet().queryByRole("button", { name })).toBeNull();
    expect(sheet().getByLabelText("Email")).toBeTruthy();
  });

  test("with both on, both buttons show above the email", async () => {
    await openSignIn();
    for (const name of names) expect(sheet().getByRole("button", { name })).toBeTruthy();
    expect(sheet().getByLabelText("Email")).toBeTruthy();
  });

  test("with only one on, only that one shows", async () => {
    await openSignIn({ ...both, apple: false });
    expect(sheet().queryByRole("button", { name: names[0] })).toBeNull();
    expect(sheet().getByRole("button", { name: names[1] })).toBeTruthy();
  });

  test("with email off, the buttons show without the email field", async () => {
    await openSignIn({ ...both, email: false });
    for (const name of names) expect(sheet().getByRole("button", { name })).toBeTruthy();
    expect(sheet().queryByLabelText("Email")).toBeNull();
    await press("Not now");
    expect(screen.queryByTestId("sheet")).toBeNull();
  });

  test.each(ways)("signing in with %s lands on Profile, signed in", async (way, name) => {
    const { sessions } = await openSignIn();
    provider[way] = { email: "sam@example.com" };
    await press(name);
    expect(await sheet().findByRole("header", { name: "You’re signed in" })).toBeTruthy();
    expect(sheet().getByText("You’re using sam@example.com.")).toBeTruthy();
    expect([...sessions.values()]).toEqual(["sam@example.com"]);
    await press("Done");
    expect(screen.getByRole("header", { name: "Profile" })).toBeTruthy();
    expect(await screen.findByText("Signed in as sam@example.com")).toBeTruthy();
    expect(screen.queryByTestId("sheet")).toBeNull();
    expect(screen.getByRole("button", { name: "Sign out" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Delete my account" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Sign in or join free" })).toBeNull();
  });

  test.each(ways)("an account made with %s can be deleted, which signs out", async (way, name) => {
    const { asked, sessions } = await openSignIn();
    provider[way] = { email: "sam@example.com" };
    await press(name);
    expect(await sheet().findByRole("header", { name: "You’re signed in" })).toBeTruthy();
    await press("Done");
    expect(await screen.findByText("Signed in as sam@example.com")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Delete my account" }));
    await press("Delete account");
    await joinPanel();
    expect(deletes(asked).map((a) => a.path)).toEqual(["/account"]);
    expect(sessions.size).toBe(0);
  });

  test.each(ways)("cancelling %s leaves the sheet as it was", async (_way, name) => {
    await openSignIn();
    await fireEvent.changeText(sheet().getByLabelText("Email"), "sam@exam");
    const before = JSON.stringify(screen.toJSON());
    await press(name);
    await act(async () => {});
    expect(JSON.stringify(screen.toJSON())).toBe(before);
    expect(sheet().queryByRole("alert")).toBeNull();
    expect(sheet().getByLabelText("Email").props.value).toBe("sam@exam");
    // The sheet still works after it.
    await fireEvent.changeText(sheet().getByLabelText("Email"), "sam@example.com");
    await press("Email me a link");
    expect(await sheet().findByRole("header", { name: "Check your email" })).toBeTruthy();
  });

  test.each(ways)("when %s breaks, the sheet says so without blaming the email", async (way, name) => {
    await openSignIn();
    provider[way] = "break";
    await press(name);
    expect(await sheet().findByText("We couldn’t sign you in. Try again in a moment.")).toBeTruthy();
    expect(sheet().queryByText(/send the email/)).toBeNull();
  });

  test("a second tap while Apple’s window is open does not open another", async () => {
    await openSignIn();
    let close = () => {};
    provider.hold = new Promise((resolve) => {
      close = resolve;
    });
    await press(names[0]);
    await press(names[0]);
    await press(names[1]);
    expect(provider.appleAsked).toBe(1);
    expect(provider.googlePages).toHaveLength(0);
    await act(async () => close());
  });
});

describe("signed in", () => {
  const sheet = () => within(screen.getByTestId("sheet"));
  const press = (name: string) => fireEvent.press(sheet().getByRole("button", { name }));
  const kept = { savedIds: ["lds-ghosts-lantern-walk"], townSlug: "manchester", townPicked: true, reminderHours: 4 };

  // Someone who signed in earlier and has saved things and choices on this phone opens Profile.
  async function openSignedIn() {
    const fake = server();
    await AsyncStorage.setItem(PHONE_STATE_KEY, JSON.stringify(kept));
    await sendLink("sam@example.com");
    await signInWithCode("sam@example.com", "123456");
    await renderRouter(appDir, { initialUrl: "/profile" });
    await screen.findByText("Signed in as sam@example.com");
    return fake;
  }

  async function openDelete() {
    const fake = await openSignedIn();
    await fireEvent.press(screen.getByRole("button", { name: "Delete my account" }));
    expect(sheet().getByRole("header", { name: "Delete your account?" })).toBeTruthy();
    return fake;
  }

  test("Profile shows the email, Sign out and Delete my account instead of the join panel", async () => {
    await openSignedIn();
    expect(screen.getByRole("button", { name: "Sign out" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Delete my account" })).toBeTruthy();
    expect(screen.queryByRole("header", { name: "Make Sidequest yours" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Sign in or join free" })).toBeNull();
  });

  test("signed out, there is no Sign out or Delete my account", async () => {
    server();
    await openProfile();
    await act(async () => {});
    await joinPanel();
  });

  test("Sign out brings the join panel back and keeps saved things and choices", async () => {
    const { sessions, asked } = await openSignedIn();
    await fireEvent.press(screen.getByRole("button", { name: "Sign out" }));
    await joinPanel();
    expect(sessions.size).toBe(0);
    expect(deletes(asked)).toEqual([]);
    expect(await stored()).toMatchObject(kept);
  });

  test("Sign out works on the phone with no network too", async () => {
    await openSignedIn();
    offline();
    await fireEvent.press(screen.getByRole("button", { name: "Sign out" }));
    await joinPanel();
  });

  test("Delete my account asks first, and Keep my account sends nothing", async () => {
    const { asked, sessions } = await openDelete();
    expect(sheet().getByRole("button", { name: "Delete account" })).toBeTruthy();
    await press("Keep my account");
    expect(screen.queryByTestId("sheet")).toBeNull();
    expect(screen.getByText("Signed in as sam@example.com")).toBeTruthy();
    expect(deletes(asked)).toEqual([]);
    expect(sessions.size).toBe(1);
  });

  test("Delete account deletes it once, signs out and keeps saved things and choices", async () => {
    const { asked, sessions } = await openDelete();
    const button = sheet().getByRole("button", { name: "Delete account" });
    await act(async () => {
      button.props.onClick?.();
      button.props.onClick?.();
    });
    await joinPanel();
    // The stand-in only deletes, and forgets the session, when the request carries it.
    expect(deletes(asked).map((a) => a.path)).toEqual(["/account"]);
    expect(sessions.size).toBe(0);
    expect(await stored()).toMatchObject(kept);
  });

  test("with no network the sheet says so, stays signed in, and trying again works", async () => {
    const { fetchSpy, sessions } = await openDelete();
    const answer = fetchSpy.getMockImplementation() as typeof fetch;
    offline();
    await press("Delete account");
    expect(await sheet().findByText(/You’re offline/)).toBeTruthy();
    expect(screen.getByText("Signed in as sam@example.com")).toBeTruthy();
    expect(sessions.size).toBe(1);
    fetchSpy.mockImplementation(answer);
    await press("Delete account");
    await joinPanel();
    expect(sessions.size).toBe(0);
  });

  test("when the server cannot delete it the sheet says so, and opening it again starts fresh", async () => {
    const { sessions } = await openDelete();
    sessions.clear();
    await press("Delete account");
    expect(await sheet().findByText(/We couldn’t delete your account/)).toBeTruthy();
    expect(screen.getByText("Signed in as sam@example.com")).toBeTruthy();
    await press("Keep my account");
    await fireEvent.press(screen.getByRole("button", { name: "Delete my account" }));
    expect(sheet().queryByText(/We couldn’t delete your account/)).toBeNull();
  });

  test("a delete that fails after the sheet was closed opens it again to say so", async () => {
    const { fetchSpy } = await openDelete();
    let fail = () => {};
    fetchSpy.mockImplementation(
      () =>
        new Promise((_resolve, reject) => {
          fail = () => reject(new TypeError("Network request failed"));
        }),
    );
    await press("Delete account");
    expect(await sheet().findByRole("button", { name: "Deleting…" })).toBeTruthy();
    // It is already on its way, so the account can no longer be kept from here.
    expect(sheet().queryByRole("button", { name: "Keep my account" })).toBeNull();
    await press("Close");
    expect(screen.queryByTestId("sheet")).toBeNull();
    await act(async () => fail());
    expect(await screen.findByTestId("sheet")).toBeTruthy();
    expect(sheet().getByText(/You’re offline/)).toBeTruthy();
  });

  test("the developer screen opens the signed-in page and each state of the delete sheet, with no real calls", async () => {
    const { asked } = server();
    await renderRouter(appDir, { initialUrl: "/dev" });
    for (const [label, words] of [
      ["delete account", /can’t undo/],
      ["deleting", /can’t undo/],
      ["delete, no network", /You’re offline/],
      ["delete failed", /We couldn’t delete your account/],
    ] as const) {
      await fireEvent.press(await screen.findByText(`Profile: ${label}`));
      await screen.findByTestId("sheet");
      expect(sheet().getByText(words)).toBeTruthy();
      await press("Close");
      expect(screen.queryByTestId("sheet")).toBeNull();
      await act(() => router.navigate("/dev"));
    }
    await fireEvent.press(await screen.findByText("Profile: signed in"));
    expect(await screen.findByText("Signed in as sam@example.com")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Delete my account" }));
    await press("Delete account");
    await press("Keep my account");
    await fireEvent.press(screen.getByRole("button", { name: "Sign out" }));
    await joinPanel();
    expect(asked.some((a) => a.method === "DELETE" || a.path === "/api/auth/sign-out")).toBe(false);
  });
});

describe("the weekly email, signed in", () => {
  const path = "/account/weekly-email";
  const sam = "sam@example.com";
  const inLeeds = { townSlug: "leeds", townPicked: true };
  const offlineLine = "You’re offline, or we can’t be reached. Check your connection and try again.";
  const failedLine = "Something went wrong with your weekly email. Try again in a moment.";
  const toggle = () => screen.getByRole("switch", { name: "Weekly email" });
  const tap = (on: boolean) => fireEvent(toggle(), "valueChange", on);
  const noProblem = () => {
    expect(screen.queryByText(offlineLine)).toBeNull();
    expect(screen.queryByText(failedLine)).toBeNull();
  };
  const settle = () => act(async () => {});
  const calls = (asked: { method: string; path: string; body: unknown }[], method: string) =>
    asked.filter((a) => a.path === path && a.method === method);

  // Opens Profile as Sam, in Leeds, and waits for the choice to be read.
  async function openAsSam(fake = server()) {
    await AsyncStorage.setItem(PHONE_STATE_KEY, JSON.stringify(inLeeds));
    await sendLink(sam);
    await signInWithCode(sam, "123456");
    await renderRouter(appDir, { initialUrl: "/profile" });
    await screen.findByText(`Signed in as ${sam}`);
    await settle();
    return fake;
  }

  // Makes calls about the weekly email wait until they are let go; the rest answer as before.
  function hold(fetchSpy: ReturnType<typeof server>["fetchSpy"]) {
    const answer = fetchSpy.getMockImplementation() as typeof fetch;
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    fetchSpy.mockImplementation(async (input, init) => {
      const reply = answer(input, init);
      if (new URL(new Request(input as RequestInfo, init).url).pathname === path) await held;
      return reply;
    });
    return () => {
      fetchSpy.mockImplementation(answer);
      return act(async () => release());
    };
  }

  test("starts off, turns on with the shown town, and is still on after the app is closed and opened", async () => {
    const { asked, weekly } = await openAsSam();
    expect(toggle().props.value).toBe(false);
    expect(screen.getByText("Picks for Leeds every Thursday.")).toBeTruthy();
    await tap(true);
    await settle();
    expect(calls(asked, "PUT").map((a) => a.body)).toEqual([{ on: true, townSlug: "leeds" }]);
    expect(weekly.get(sam)).toEqual({ on: true, townSlug: "leeds" });
    noProblem();
    await screen.unmount();

    await renderRouter(appDir, { initialUrl: "/profile" });
    await screen.findByText(`Signed in as ${sam}`);
    await waitFor(() => expect(toggle().props.value).toBe(true));
    // The old field kept on the phone is neither written nor read.
    await tap(false);
    await settle();
    expect(weekly.get(sam)?.on).toBe(false);
    expect((await stored()).weeklyEmail).not.toBe(false);
  });

  test("shows off when Profile is opened again after unsubscribing from an email", async () => {
    const { weekly } = await openAsSam();
    await tap(true);
    await settle();
    await act(() => router.navigate("/"));
    weekly.set(sam, { on: false, townSlug: "leeds" });
    await act(() => router.navigate("/profile"));
    await waitFor(() => expect(toggle().props.value).toBe(false));
  });

  test("reads the choice again when the app comes back to the front", async () => {
    const listeners = new Set<(state: AppStateStatus) => void>();
    jest.spyOn(AppState, "addEventListener").mockImplementation((_type, listener) => {
      listeners.add(listener as (state: AppStateStatus) => void);
      return { remove: () => listeners.delete(listener as (state: AppStateStatus) => void) } as never;
    });
    const { weekly } = await openAsSam();
    expect(toggle().props.value).toBe(false);
    weekly.set(sam, { on: true, townSlug: "leeds" });
    await act(async () => {
      for (const tell of [...listeners]) tell("active");
    });
    await waitFor(() => expect(toggle().props.value).toBe(true));
  });

  test("moves at once, and ignores taps until the server has answered", async () => {
    const { asked, fetchSpy, weekly } = await openAsSam();
    const release = hold(fetchSpy);
    await tap(true);
    expect(toggle().props.value).toBe(true);
    await tap(false);
    expect(toggle().props.value).toBe(true);
    await release();
    expect(toggle().props.value).toBe(true);
    expect(calls(asked, "PUT")).toHaveLength(1);
    expect(weekly.get(sam)?.on).toBe(true);
  });

  test("ignores taps until the first read has answered", async () => {
    const fake = server();
    fake.weekly.set(sam, { on: true, townSlug: "leeds" });
    const release = hold(fake.fetchSpy);
    await openAsSam(fake);
    await tap(true);
    await settle();
    expect(toggle().props.value).toBe(false);
    expect(calls(fake.asked, "PUT")).toEqual([]);
    expect(screen.queryByTestId("sheet")).toBeNull();
    await release();
    expect(toggle().props.value).toBe(true);
  });

  test("a read still on its way when the switch is tapped does not undo the tap", async () => {
    const { asked, fetchSpy } = await openAsSam();
    await act(() => router.navigate("/"));
    // The stand-in answers 'off' to this read before the tap; the answer arrives after it.
    const release = hold(fetchSpy);
    await act(() => router.navigate("/profile"));
    await waitFor(() => expect(calls(asked, "GET")).toHaveLength(2));
    await tap(true);
    await release();
    expect(toggle().props.value).toBe(true);
  });

  test("with no network it goes back and says why, and works once the network is there", async () => {
    const { fetchSpy, weekly } = await openAsSam();
    const answer = fetchSpy.getMockImplementation() as typeof fetch;
    offline();
    await tap(true);
    expect(await screen.findByText(offlineLine)).toBeTruthy();
    expect(toggle().props.value).toBe(false);
    fetchSpy.mockImplementation(answer);
    await tap(true);
    await settle();
    noProblem();
    expect(toggle().props.value).toBe(true);
    expect(weekly.get(sam)?.on).toBe(true);
  });

  test("when the server refuses, it goes back and says so", async () => {
    const { sessions } = await openAsSam();
    sessions.clear();
    await tap(true);
    expect(await screen.findByText(failedLine)).toBeTruthy();
    expect(toggle().props.value).toBe(false);
  });

  test("when the first read gets no answer it says so, instead of only looking off", async () => {
    const fake = server();
    const answer = fake.fetchSpy.getMockImplementation() as typeof fetch;
    fake.weekly.set(sam, { on: true, townSlug: "leeds" });
    fake.fetchSpy.mockImplementation((input, init) =>
      new URL(new Request(input as RequestInfo, init).url).pathname === path
        ? Promise.reject(new TypeError("Network request failed"))
        : answer(input, init),
    );
    await openAsSam(fake);
    expect(await screen.findByText(offlineLine)).toBeTruthy();
    fake.fetchSpy.mockImplementation(answer);
    await act(() => router.navigate("/"));
    await act(() => router.navigate("/profile"));
    await waitFor(() => expect(toggle().props.value).toBe(true));
    noProblem();
  });

  test("signing out shows it off and leaves the choice on the account alone", async () => {
    const { weekly } = await openAsSam();
    await tap(true);
    await settle();
    await fireEvent.press(screen.getByRole("button", { name: "Sign out" }));
    await joinPanel();
    expect(toggle().props.value).toBe(false);
    expect(screen.getByText("Picks for your town every Thursday. Needs a free account.")).toBeTruthy();
    expect(weekly.get(sam)?.on).toBe(true);
  });

  test("the developer screen opens the switch on, off and failed, with no real calls", async () => {
    const { asked } = server();
    await renderRouter(appDir, { initialUrl: "/dev" });
    for (const [label, on, problem] of [
      ["on", true, null],
      ["off", false, null],
      ["failed", false, failedLine],
    ] as const) {
      await fireEvent.press(await screen.findByText(`Profile weekly email: ${label}`));
      expect(await screen.findByText("Signed in as sam@example.com")).toBeTruthy();
      expect(toggle().props.value).toBe(on);
      if (problem) expect(screen.getByText(problem)).toBeTruthy();
      else noProblem();
      await act(() => router.navigate("/dev"));
    }
    expect(asked.some((a) => a.path === path)).toBe(false);
  });
});
