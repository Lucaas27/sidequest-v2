import type { SignInOptions } from "@app/shared";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { AccountProvider, useAccount } from "./account";

// The network edge only: a stand-in for the phone's fetch that answers like our sign-in server would.
// It sends one emailed code per address, sets a session cookie for the right code, and knows the session by it.
const allOn: SignInOptions = { enabled: true, email: true, apple: false, google: false };
const sessionCookie = "better-auth.session_token";

function server(options: SignInOptions = allOn) {
  const codes = new Map<string, string>();
  const sessions = new Map<string, string>();
  const asked: { method: string; path: string; body: unknown }[] = [];
  const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });
  const fetchSpy = jest.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const request = new Request(input as RequestInfo, init);
    const { pathname } = new URL(request.url);
    const text = request.method === "GET" ? "" : await request.text();
    const body = text ? JSON.parse(text) : null;
    asked.push({ method: request.method, path: pathname, body });
    const token = (request.headers.get("cookie") ?? "").match(new RegExp(`${sessionCookie}=([^;]+)`))?.[1];
    const email = token ? sessions.get(token) : undefined;

    if (pathname === "/sign-in/options") return json(options);
    if (pathname === "/api/auth/email-otp/send-verification-otp") {
      codes.set(body.email, "123456");
      return json({ success: true });
    }
    if (pathname === "/api/auth/sign-in/email-otp") {
      if (codes.get(body.email) !== body.otp) return json({ code: "INVALID_OTP", message: "Invalid OTP" }, 400);
      const made = `token-${sessions.size + 1}`;
      sessions.set(made, body.email);
      return json({ token: made, user: { id: "user-1", email: body.email, name: "" } }, 200, {
        "set-cookie": `${sessionCookie}=${made}; Max-Age=604800; Path=/; HttpOnly; SameSite=Lax`,
      });
    }
    if (pathname === "/api/auth/get-session") {
      if (!email) return json(null);
      const expiresAt = new Date(Date.now() + 86_400_000).toISOString();
      return json({
        session: { id: "session-1", token, userId: "user-1", expiresAt },
        user: { id: "user-1", email, name: "" },
      });
    }
    if (pathname === "/api/auth/sign-out") {
      if (token) sessions.delete(token);
      return json({ success: true }, 200, { "set-cookie": `${sessionCookie}=; Max-Age=0; Path=/` });
    }
    return json({ error: "not_found" }, 404);
  });
  return { fetchSpy, asked, sessions };
}

function offline() {
  return jest
    .spyOn(globalThis, "fetch")
    .mockImplementation(() => Promise.reject(new TypeError("Network request failed")));
}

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
});
