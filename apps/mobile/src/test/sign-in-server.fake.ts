import { AccountState, type SignInOptions, ukTowns, WeeklyEmailChoice, type WeeklyEmailReply } from "@app/shared";
import { fakeHash } from "./provider-sign-in.fake";

// The network edge only: a stand-in for the phone's fetch that answers like our sign-in server would.
// It sends one emailed code per address, sets a session cookie for the right code, and knows the session by it.
// It takes the Apple and Google tokens made in provider-sign-in.fake.ts, and answers as Google's own token address too.
// It also keeps each person's account copy, as GET and PUT /account/state do; `states` holds them by address.
// `weekly` holds each person's weekly email choice by address, for GET and PUT /account/weekly-email. Change it in a test
// to act as the unsubscribe link in an email.
export const allOn: SignInOptions = { enabled: true, email: true, apple: false, google: false };
const sessionCookie = "better-auth.session_token";

export function server(options: SignInOptions = allOn) {
  const codes = new Map<string, string>();
  const sessions = new Map<string, string>();
  const states = new Map<string, AccountState>();
  const weekly = new Map<string, WeeklyEmailChoice>();
  const asked: { method: string; path: string; body: unknown }[] = [];
  const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });
  const fetchSpy = jest.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const request = new Request(input as RequestInfo, init);
    const { hostname, pathname } = new URL(request.url);
    const text = request.method === "GET" ? "" : await request.text();
    if (hostname === "oauth2.googleapis.com") {
      const form = new URLSearchParams(text);
      const [challenge, address] = (form.get("code") ?? "").split(" ");
      asked.push({ method: request.method, path: `google${pathname}`, body: Object.fromEntries(form) });
      if (challenge !== fakeHash(form.get("code_verifier") ?? "")) return json({ error: "invalid_grant" }, 400);
      return json({ access_token: "google-access", id_token: `google:${address}`, token_type: "Bearer" });
    }
    const body = text ? JSON.parse(text) : null;
    asked.push({ method: request.method, path: pathname, body });
    const token = (request.headers.get("cookie") ?? "").match(new RegExp(`${sessionCookie}=([^;]+)`))?.[1];
    const email = token ? sessions.get(token) : undefined;

    if (pathname === "/sign-in/options") return json(options);
    if (pathname === "/api/auth/email-otp/send-verification-otp") {
      codes.set(body.email, "123456");
      return json({ success: true });
    }
    const signIn = (address: string, more: object = {}) => {
      const made = `token-${sessions.size + 1}`;
      sessions.set(made, address);
      return json({ ...more, token: made, user: { id: "user-1", email: address, name: "" } }, 200, {
        "set-cookie": `${sessionCookie}=${made}; Max-Age=604800; Path=/; HttpOnly; SameSite=Lax`,
      });
    };
    if (pathname === "/api/auth/sign-in/email-otp") {
      if (codes.get(body.email) !== body.otp) return json({ code: "INVALID_OTP", message: "Invalid OTP" }, 400);
      return signIn(body.email);
    }
    if (pathname === "/api/auth/sign-in/social") {
      if (!options[body.provider as "apple" | "google"]) return json({ code: "PROVIDER_NOT_FOUND" }, 404);
      const [from, address] = String(body.idToken?.token).split(":");
      if (from !== body.provider || !address) return json({ code: "INVALID_TOKEN" }, 401);
      return signIn(address, { redirect: false });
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
    if (pathname === "/account" && request.method === "DELETE") {
      if (!email) return json({ error: "sign_in_needed" }, 401);
      // Every session of that person, their account copy and their weekly email choice go with the account. Like the real server, the reply
      // clears no cookie.
      for (const [kept, owner] of sessions) if (owner === email) sessions.delete(kept);
      states.delete(email);
      weekly.delete(email);
      return json({ deleted: true });
    }
    if (pathname === "/account/state") {
      if (!email) return json({ error: "sign_in_needed" }, 401);
      if (request.method === "PUT") {
        const sent = AccountState.safeParse(body);
        if (!sent.success) return json({ error: "bad_account_state" }, 400);
        states.set(email, sent.data);
      }
      const state = states.get(email);
      return state ? json(state) : json({ error: "no_account_state" }, 404);
    }
    if (pathname === "/account/weekly-email") {
      if (!email) return json({ error: "sign_in_needed" }, 401);
      if (request.method === "PUT") {
        const sent = WeeklyEmailChoice.safeParse(body);
        if (!sent.success || !ukTowns().some((town) => town.slug === sent.data.townSlug)) {
          return json({ error: "bad_weekly_email" }, 400);
        }
        weekly.set(email, sent.data);
      }
      return json({ on: weekly.get(email)?.on ?? false } satisfies WeeklyEmailReply);
    }
    return json({ error: "not_found" }, 404);
  });
  return { fetchSpy, asked, sessions, states, weekly };
}

// The network is gone: no call gets an answer.
export function offline() {
  return jest
    .spyOn(globalThis, "fetch")
    .mockImplementation(() => Promise.reject(new TypeError("Network request failed")));
}
