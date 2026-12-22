import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { Platform } from "react-native";
import { provider } from "../test/provider-sign-in.fake";
import { keychain } from "../test/secure-store.fake";
import { allOn, offline, server } from "../test/sign-in-server.fake";
import { AccountProvider, useAccount } from "./account";

const wrapper = ({ children }: { children: ReactNode }) => <AccountProvider>{children}</AccountProvider>;

async function show() {
  const view = await renderHook(() => useAccount(), { wrapper });
  return view;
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

  test("accounts are off and nothing goes over the network", async () => {
    const fetchSpy = offline();
    const { result } = await show();
    await act(async () => {});
    expect(result.current.status).toBe("off");
    expect(result.current.email).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe("with a server address", () => {
  beforeEach(() => {
    process.env.EXPO_PUBLIC_API_URL = "https://api.example.com/";
  });
  afterAll(() => {
    delete process.env.EXPO_PUBLIC_API_URL;
  });

  test("sign-in switched off on the server means off", async () => {
    const { asked } = server({ enabled: false, email: false, apple: false, google: false });
    const { result } = await show();
    await waitFor(() => expect(result.current.checked).toBe(true));
    expect(result.current.status).toBe("off");
    expect(result.current.options?.enabled).toBe(false);
    expect(asked.map((a) => a.path)).toEqual(["/sign-in/options"]);
  });

  test("sign-in on and no session means signed out", async () => {
    server();
    const { result } = await show();
    await waitFor(() => expect(result.current.status).toBe("signed-out"));
    expect(result.current.email).toBeNull();
    expect(result.current.options).toEqual(allOn);
  });

  test("sending the link asks the server to email a sign-in code", async () => {
    const { asked } = server();
    const { result } = await show();
    await waitFor(() => expect(result.current.status).toBe("signed-out"));
    let error: unknown = "unset";
    await act(async () => {
      error = await result.current.sendLink("sam@example.com");
    });
    expect(error).toBeNull();
    const sent = asked.find((a) => a.path === "/api/auth/email-otp/send-verification-otp");
    expect(sent?.method).toBe("POST");
    expect(sent?.body).toEqual({ email: "sam@example.com", type: "sign-in" });
  });

  test("the right code signs in with the email, and the session is still there next time", async () => {
    server();
    const first = await show();
    await waitFor(() => expect(first.result.current.status).toBe("signed-out"));
    await act(async () => {
      await first.result.current.sendLink("sam@example.com");
    });
    let error: unknown = "unset";
    await act(async () => {
      error = await first.result.current.signInWithCode("sam@example.com", "123456");
    });
    expect(error).toBeNull();
    expect(first.result.current.status).toBe("signed-in");
    expect(first.result.current.email).toBe("sam@example.com");
    await first.unmount();

    // Opening the app again: the kept session cookie is sent and the server knows who it is.
    const again = await show();
    await waitFor(() => expect(again.result.current.status).toBe("signed-in"));
    expect(again.result.current.email).toBe("sam@example.com");
  });

  test("a wrong code gives an error the caller can read and stays signed out", async () => {
    server();
    const { result } = await show();
    await waitFor(() => expect(result.current.status).toBe("signed-out"));
    await act(async () => {
      await result.current.sendLink("sam@example.com");
    });
    let error: unknown = null;
    await act(async () => {
      error = await result.current.signInWithCode("sam@example.com", "000000");
    });
    expect(error).toBe("wrong_code");
    expect(result.current.status).toBe("signed-out");
    expect(result.current.email).toBeNull();
  });

  test("with the network gone, asking for a code gives a no-network error", async () => {
    server();
    const { result } = await show();
    await waitFor(() => expect(result.current.status).toBe("signed-out"));
    offline();
    let error: unknown = null;
    await act(async () => {
      error = await result.current.sendLink("sam@example.com");
    });
    expect(error).toBe("no_network");
    await act(async () => {
      error = await result.current.signInWithCode("sam@example.com", "123456");
    });
    expect(error).toBe("no_network");
    expect(result.current.status).toBe("signed-out");
  });

  test("with the network gone at start, a signed-in phone stays signed in from what it kept", async () => {
    server();
    const first = await show();
    await waitFor(() => expect(first.result.current.status).toBe("signed-out"));
    await act(async () => {
      await first.result.current.sendLink("sam@example.com");
      await first.result.current.signInWithCode("sam@example.com", "123456");
    });
    expect(first.result.current.status).toBe("signed-in");
    await first.unmount();

    jest.restoreAllMocks();
    jest.spyOn(console, "warn").mockImplementation(() => {});
    offline();
    const again = await show();
    await waitFor(() => expect(again.result.current.checked).toBe(true));
    expect(again.result.current.status).toBe("signed-in");
    expect(again.result.current.email).toBe("sam@example.com");
  });

  test("signing out returns to signed out and forgets the session", async () => {
    const { asked, sessions } = server();
    const { result } = await show();
    await waitFor(() => expect(result.current.status).toBe("signed-out"));
    await act(async () => {
      await result.current.sendLink("sam@example.com");
      await result.current.signInWithCode("sam@example.com", "123456");
    });
    expect(result.current.status).toBe("signed-in");
    await act(async () => {
      await result.current.signOut();
    });
    expect(result.current.status).toBe("signed-out");
    expect(result.current.email).toBeNull();
    expect(asked.some((a) => a.path === "/api/auth/sign-out")).toBe(true);
    expect(sessions.size).toBe(0);
  });

  // Signs in, then closes the app, so the next start has a kept session.
  async function signedInBefore() {
    const first = await show();
    await waitFor(() => expect(first.result.current.status).toBe("signed-out"));
    await act(async () => {
      await first.result.current.sendLink("sam@example.com");
      await first.result.current.signInWithCode("sam@example.com", "123456");
    });
    expect(first.result.current.status).toBe("signed-in");
    await first.unmount();
  }

  test("while a slow server has not answered, a signed-in phone already shows as signed in", async () => {
    const { fetchSpy } = server();
    await signedInBefore();
    fetchSpy.mockImplementation(() => new Promise(() => {}));
    const again = await show();
    await waitFor(() => expect(again.result.current.status).toBe("signed-in"));
    expect(again.result.current.email).toBe("sam@example.com");
    expect(again.result.current.checked).toBe(false);
  });

  test("an old session answer that comes late does not undo a sign-in", async () => {
    const { fetchSpy } = server();
    const first = await show();
    await waitFor(() => expect(first.result.current.status).toBe("signed-out"));
    await first.unmount();

    const answer = fetchSpy.getMockImplementation() as typeof fetch;
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    let holding = false;
    fetchSpy.mockImplementation(async (input, init) => {
      const reply = await answer(input, init);
      if (String(input).endsWith("/get-session") && !holding) {
        holding = true;
        await held;
      }
      return reply;
    });
    const { result } = await show();
    await waitFor(() => expect(holding).toBe(true));
    await act(async () => {
      await result.current.sendLink("sam@example.com");
      await result.current.signInWithCode("sam@example.com", "123456");
    });
    await act(async () => release());
    await waitFor(() => expect(result.current.checked).toBe(true));
    expect(result.current.status).toBe("signed-in");
    expect(result.current.email).toBe("sam@example.com");
  });

  test("signing in before the server has said what it offers still counts, even if it never does", async () => {
    const { fetchSpy } = server();
    const answer = fetchSpy.getMockImplementation() as typeof fetch;
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    fetchSpy.mockImplementation(async (input, init) => {
      if (!String(input).endsWith("/sign-in/options")) return answer(input, init);
      await held;
      return new Response("", { status: 500 });
    });
    const { result } = await show();
    await act(async () => {
      await result.current.sendLink("sam@example.com");
      await result.current.signInWithCode("sam@example.com", "123456");
    });
    expect(result.current.checked).toBe(false);
    expect(result.current.status).toBe("signed-in");
    await act(async () => release());
    await waitFor(() => expect(result.current.checked).toBe(true));
    expect(result.current.status).toBe("signed-in");
    expect(result.current.email).toBe("sam@example.com");
  });

  test("deleting the account signs the phone out, now and the next time it opens", async () => {
    const { asked, sessions } = server();
    await signedInBefore();
    const { result, unmount } = await show();
    await waitFor(() => expect(result.current.checked).toBe(true));
    let error: unknown = "unset";
    await act(async () => {
      error = await result.current.deleteAccount();
    });
    expect(error).toBeNull();
    expect(asked.filter((a) => a.method === "DELETE").map((a) => a.path)).toEqual(["/account"]);
    expect(sessions.size).toBe(0);
    expect(result.current.status).toBe("signed-out");
    expect(result.current.options).toEqual(allOn);
    expect([...keychain.items.values()].join()).not.toContain("token-");
    await unmount();

    const again = await show();
    await waitFor(() => expect(again.result.current.checked).toBe(true));
    expect(again.result.current.status).toBe("signed-out");
  });

  test("a deleted account stays deleted when the sign-out after it gets no answer", async () => {
    const { fetchSpy } = server();
    await signedInBefore();
    const { result } = await show();
    await waitFor(() => expect(result.current.checked).toBe(true));
    const answer = fetchSpy.getMockImplementation() as typeof fetch;
    fetchSpy.mockImplementation((input, init) =>
      String(input).endsWith("/sign-out")
        ? Promise.reject(new TypeError("Network request failed"))
        : answer(input, init),
    );
    let error: unknown = "unset";
    await act(async () => {
      error = await result.current.deleteAccount();
    });
    expect(error).toBeNull();
    expect(result.current.status).toBe("signed-out");
    expect([...keychain.items.values()].join()).not.toContain("token-");
  });

  test.each([
    ["no network", "no_network", () => Promise.reject(new TypeError("Network request failed"))],
    ["a server error", "failed", async () => new Response("", { status: 500 })],
    ["too many tries", "too_many_tries", async () => new Response("", { status: 429 })],
  ])("with %s, deleting the account gives an error and stays signed in", async (_name, expected, reply) => {
    const { fetchSpy, sessions } = server();
    await signedInBefore();
    const { result } = await show();
    await waitFor(() => expect(result.current.checked).toBe(true));
    fetchSpy.mockImplementation(reply);
    let error: unknown = null;
    await act(async () => {
      error = await result.current.deleteAccount();
    });
    expect(error).toBe(expected);
    expect(result.current.status).toBe("signed-in");
    expect(result.current.email).toBe("sam@example.com");
    expect(sessions.size).toBe(1);
  });

  test("signing out with the network gone still forgets the session on the phone", async () => {
    server();
    await signedInBefore();
    const { result, unmount } = await show();
    await waitFor(() => expect(result.current.checked).toBe(true));
    const online = (globalThis.fetch as unknown as jest.SpyInstance).getMockImplementation();
    offline();
    let error: unknown = null;
    await act(async () => {
      error = await result.current.signOut();
    });
    expect(error).toBe("no_network");
    expect(result.current.status).toBe("signed-out");
    await unmount();

    jest.spyOn(globalThis, "fetch").mockImplementation(online as typeof fetch);
    const again = await show();
    await waitFor(() => expect(again.result.current.checked).toBe(true));
    expect(again.result.current.status).toBe("signed-out");
  });

  describe("with Apple and Google", () => {
    const both = { ...allOn, apple: true, google: true };
    const clientId = "1234-abc.apps.googleusercontent.com";
    beforeEach(() => {
      process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID = clientId;
    });
    afterEach(() => {
      delete process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
      jest.replaceProperty(Platform, "OS", "ios");
    });

    async function signedOut(options = both) {
      const fake = server(options);
      const { result } = await show();
      await waitFor(() => expect(result.current.status).toBe("signed-out"));
      const signIn = async (way: "apple" | "google") => {
        let error: unknown = "unset";
        await act(async () => {
          error = await (way === "apple" ? result.current.signInWithApple() : result.current.signInWithGoogle());
        });
        return error;
      };
      return { ...fake, result, signIn };
    }

    test("offers what the server has on", async () => {
      expect((await signedOut()).result.current.providers).toEqual(["apple", "google"]);
      expect((await signedOut({ ...both, apple: false })).result.current.providers).toEqual(["google"]);
      expect((await signedOut(allOn)).result.current.providers).toEqual([]);
    });

    test("does not offer Google without a client id in the build", async () => {
      delete process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
      expect((await signedOut()).result.current.providers).toEqual(["apple"]);
    });

    test("offers neither on Android, where only the emailed code is set up", async () => {
      jest.replaceProperty(Platform, "OS", "android");
      expect((await signedOut()).result.current.providers).toEqual([]);
    });

    test("Apple's token signs the person in, and the session is kept", async () => {
      const { asked, result, signIn, sessions } = await signedOut();
      provider.apple = { email: "sam@example.com" };
      expect(await signIn("apple")).toBeNull();
      expect(result.current).toMatchObject({ status: "signed-in", email: "sam@example.com" });
      expect(asked.find((a) => a.path === "/api/auth/sign-in/social")?.body).toEqual({
        provider: "apple",
        idToken: { token: "apple:sam@example.com" },
      });
      expect([...sessions.values()]).toEqual(["sam@example.com"]);
      const again = await show();
      await waitFor(() => expect(again.result.current.checked).toBe(true));
      expect(again.result.current.email).toBe("sam@example.com");
    });

    test("Google's page is opened for this app, and its token signs the person in", async () => {
      const { asked, result, signIn } = await signedOut();
      provider.google = { email: "sam@example.com" };
      expect(await signIn("google")).toBeNull();
      expect(result.current).toMatchObject({ status: "signed-in", email: "sam@example.com" });
      const [page] = provider.googlePages;
      expect(page?.origin).toBe("https://accounts.google.com");
      expect(Object.fromEntries(page?.searchParams ?? [])).toMatchObject({
        client_id: clientId,
        redirect_uri: "com.googleusercontent.apps.1234-abc:/oauthredirect",
        response_type: "code",
        scope: "openid email",
        code_challenge_method: "S256",
      });
      expect(asked.find((a) => a.path === "/api/auth/sign-in/social")?.body).toEqual({
        provider: "google",
        idToken: { token: "google:sam@example.com" },
      });
    });

    test.each(["apple", "google"] as const)("closing the %s window gives cancelled and asks nothing", async (way) => {
      const { asked, result, signIn } = await signedOut();
      expect(await signIn(way)).toBe("cancelled");
      expect(result.current.status).toBe("signed-out");
      expect(asked.some((a) => a.path === "/api/auth/sign-in/social")).toBe(false);
    });

    test("saying no on Google's page is cancelled too", async () => {
      const { signIn } = await signedOut();
      provider.google = "refuse";
      expect(await signIn("google")).toBe("cancelled");
    });

    test.each(["apple", "google"] as const)("a broken %s window gives failed", async (way) => {
      const { result, signIn } = await signedOut();
      provider[way] = "break";
      expect(await signIn(way)).toBe("failed");
      expect(result.current.status).toBe("signed-out");
    });

    test.each(["apple", "google"] as const)("with the network gone, %s gives no_network", async (way) => {
      const { signIn } = await signedOut();
      provider[way] = { email: "sam@example.com" };
      offline();
      expect(await signIn(way)).toBe("no_network");
    });

    test.each(["apple", "google"] as const)("a %s token the server refuses gives failed", async (way) => {
      const { result, signIn } = await signedOut();
      provider[way] = { email: "" };
      expect(await signIn(way)).toBe("failed");
      expect(result.current.status).toBe("signed-out");
    });
  });
});
