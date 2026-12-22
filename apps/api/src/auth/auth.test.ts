import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { nextAddress } from "../../test/addresses.ts";
import { createFakeMailer } from "../mailer/fake.ts";
import { type AuthOptions, appleAudience, createAuth, reviewerEmail } from "./auth.ts";

const base = "http://localhost:8787";
// Each request comes from its own address unless a test names one, because the limit counts by address.
const headers = (address = nextAddress()) => ({
  "content-type": "application/json",
  origin: base,
  "cf-connecting-ip": address,
});

describe("auth switched off", () => {
  it("answers every auth route with 404 sign_in_is_off", async () => {
    const auth = createAuth({ enabled: false, mailer: createFakeMailer() });
    for (const [method, path] of [
      ["POST", "/api/auth/email-otp/send-verification-otp"],
      ["POST", "/api/auth/sign-in/social"],
      ["GET", "/api/auth/get-session"],
      ["GET", "/api/auth/anything/else"],
    ]) {
      const res = await auth.handler(new Request(`${base}${path}`, { method }));
      expect(res.status).toBe(404);
      expect(await res.json()).toEqual({ error: "sign_in_is_off" });
    }
  });
});

describe("auth switched on without its secret", () => {
  it.each([undefined, ""])("behaves as sign-in off when the secret is %j", async (secret) => {
    const mailer = createFakeMailer();
    const auth = createAuth({ enabled: true, mailer, database: env.DB, secret, baseURL: base, reviewCode: "123456" });
    const res = await auth.handler(
      new Request(`${base}/api/auth/email-otp/send-verification-otp`, {
        method: "POST",
        headers: headers(),
        body: JSON.stringify({ email: "person@example.com", type: "sign-in" }),
      }),
    );
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "sign_in_is_off" });
    expect(mailer.sent).toHaveLength(0);
    expect(await auth.getSession(new Headers())).toBeNull();
  });
});

describe("auth switched on", () => {
  const options = (mailer: ReturnType<typeof createFakeMailer>) => ({
    enabled: true,
    mailer,
    database: env.DB,
    secret: "test-secret-test-secret-test-secret-0000",
    baseURL: base,
  });

  it("sends exactly one email holding a 6-digit code", async () => {
    const mailer = createFakeMailer();
    const auth = createAuth(options(mailer));
    const res = await auth.handler(
      new Request(`${base}/api/auth/email-otp/send-verification-otp`, {
        method: "POST",
        headers: headers(),
        body: JSON.stringify({ email: "person@example.com", type: "sign-in" }),
      }),
    );
    expect(res.status).toBe(200);
    expect(mailer.sent).toHaveLength(1);
    expect(mailer.sent[0]?.to).toBe("person@example.com");
    expect(mailer.sent[0]?.text).toMatch(/\b\d{6}\b/);
  });

  it("emails a link to the open page on the asked origin and the same code, titled 'Sign in to Sidequest'", async () => {
    const mailer = createFakeMailer();
    const auth = createAuth(options(mailer));
    await auth.handler(
      new Request("https://api.example.com/api/auth/email-otp/send-verification-otp", {
        method: "POST",
        headers: headers(),
        body: JSON.stringify({ email: "a+b@example.com", type: "sign-in" }),
      }),
    );
    expect(mailer.sent).toHaveLength(1);
    const { subject, text } = mailer.sent[0] ?? { subject: "", text: "" };
    expect(subject).toBe("Sign in to Sidequest");
    const code = text.match(/\b(\d{6})\b/)?.[1];
    expect(code).toBeDefined();
    const link = text.match(/https:\/\/api\.example\.com\/sign-in\/open\?\S+/)?.[0];
    expect(link).toBeDefined();
    const url = new URL(link ?? "");
    expect(url.searchParams.get("email")).toBe("a+b@example.com");
    expect(url.searchParams.get("code")).toBe(code);
  });

  it("trusts the app's own address as an origin, and no other app's", async () => {
    const ask = (origin: string) =>
      createAuth({ ...options(createFakeMailer()), appScheme: "sidequest-v2" }).handler(
        new Request(`${base}/api/auth/email-otp/send-verification-otp`, {
          method: "POST",
          headers: { ...headers(), origin, cookie: "a=b" },
          body: JSON.stringify({ email: "person@example.com", type: "sign-in" }),
        }),
      );
    expect((await ask("sidequest-v2://")).status).toBe(200);
    expect((await ask("other-app://")).status).toBe(403);
  });

  it("has no password sign-in", async () => {
    const auth = createAuth(options(createFakeMailer()));
    const res = await auth.handler(
      new Request(`${base}/api/auth/sign-in/email`, {
        method: "POST",
        headers: headers(),
        body: JSON.stringify({ email: "person@example.com", password: "password-1234" }),
      }),
    );
    expect(res.status).toBeGreaterThanOrEqual(400);
  });

  describe("too many requests from one address", () => {
    const post = (auth: ReturnType<typeof createAuth>, path: string, body: object, sent: Record<string, string>) =>
      auth.handler(
        new Request(`${base}/api/auth${path}`, { method: "POST", headers: sent, body: JSON.stringify(body) }),
      );
    const ask = (auth: ReturnType<typeof createAuth>, email: string, sent: Record<string, string>) =>
      post(auth, "/email-otp/send-verification-otp", { email, type: "sign-in" }, sent);

    it("refuses a sixth code request, sends no email for it, and still answers another address", async () => {
      const mailer = createFakeMailer();
      const flooder = nextAddress();
      // The Worker makes a new auth for every request, so the count must live outside it.
      for (let i = 0; i < 5; i++) {
        expect((await ask(createAuth(options(mailer)), `flood-${i}@example.com`, headers(flooder))).status).toBe(200);
      }
      const refused = await ask(createAuth(options(mailer)), "flood-6@example.com", headers(flooder));
      expect(refused.status).toBe(429);
      expect(Number(refused.headers.get("x-retry-after"))).toBeGreaterThan(0);
      expect(mailer.sent).toHaveLength(5);

      expect((await ask(createAuth(options(mailer)), "neighbour@example.com", headers())).status).toBe(200);
      expect(mailer.sent).toHaveLength(6);
    });

    it("answers the address again once ten minutes have passed", async () => {
      const auth = createAuth(options(createFakeMailer()));
      const address = nextAddress();
      for (let i = 0; i < 5; i++) await ask(auth, "waiter@example.com", headers(address));
      const passes = (minutes: number) =>
        env.DB.prepare('UPDATE "rateLimit" SET "lastRequest" = "lastRequest" - ? WHERE "key" LIKE ?')
          .bind(minutes * 60_000, `${address}|%`)
          .run();
      await passes(9);
      expect((await ask(auth, "waiter@example.com", headers(address))).status).toBe(429);
      await passes(1);
      expect((await ask(auth, "waiter@example.com", headers(address))).status).toBe(200);
    });

    it("counts by cf-connecting-ip, whatever x-forwarded-for says", async () => {
      const auth = createAuth(options(createFakeMailer()));
      const address = nextAddress();
      const statuses: number[] = [];
      for (let i = 0; i < 6; i++) {
        const sent = { ...headers(address), "x-forwarded-for": nextAddress() };
        statuses.push((await ask(auth, "hider@example.com", sent)).status);
      }
      expect(statuses).toEqual([200, 200, 200, 200, 200, 429]);
    });

    it("counts requests sent at the same moment", async () => {
      const mailer = createFakeMailer();
      const address = nextAddress();
      const all = await Promise.all(
        Array.from({ length: 12 }, (_, i) =>
          ask(createAuth(options(mailer)), `rush-${i}@example.com`, headers(address)),
        ),
      );
      expect(all.filter((res) => res.status === 200)).toHaveLength(5);
      expect(all.filter((res) => res.status === 429)).toHaveLength(7);
      expect(mailer.sent).toHaveLength(5);
    });

    // Each has a count of its own, so leaving them open would give one address more emails.
    it.each(["/email-otp/request-password-reset", "/forget-password/email-otp"])(
      "has no %s, which would email a code the app never uses",
      async (path) => {
        const mailer = createFakeMailer();
        const auth = createAuth(options(mailer));
        await ask(auth, "member@example.com", headers());
        const code = mailer.sent[0]?.text.match(/\b(\d{6})\b/)?.[1] ?? "";
        const signedIn = await post(auth, "/sign-in/email-otp", { email: "member@example.com", otp: code }, headers());
        expect(signedIn.status).toBe(200);
        expect((await post(auth, path, { email: "member@example.com" }, headers())).status).toBe(404);
        expect(mailer.sent).toHaveLength(1);
      },
    );

    it("refuses an eleventh try at a code, even the right one, and still takes it from another address", async () => {
      const mailer = createFakeMailer();
      const auth = createAuth(options(mailer));
      const guesser = nextAddress();
      const signIn = (email: string, otp: string, sent: Record<string, string>) =>
        post(auth, "/sign-in/email-otp", { email, otp }, sent);
      for (let i = 0; i < 10; i++) {
        expect((await signIn(`guess-${i}@example.com`, "000000", headers(guesser))).status).toBe(400);
      }
      await ask(auth, "owner@example.com", headers());
      const code = mailer.sent[0]?.text.match(/\b(\d{6})\b/)?.[1] ?? "";
      expect((await signIn("owner@example.com", code, headers(guesser))).status).toBe(429);
      expect((await signIn("owner@example.com", code, headers())).status).toBe(200);
    });
  });

  describe("too many emailed codes from one address in a day", () => {
    const noon = new Date();
    noon.setUTCHours(12, 0, 0, 0);
    // Only the clock is held, so no test runs over midnight UTC.
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["Date"], now: noon });
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    const ask = (mailer: ReturnType<typeof createFakeMailer>, address: string, more: Partial<AuthOptions> = {}) =>
      createAuth({ ...options(mailer), ...more }).handler(
        new Request(`${base}/api/auth/email-otp/send-verification-otp`, {
          method: "POST",
          headers: headers(address),
          body: JSON.stringify({ email: more.reviewCode ? reviewerEmail : "person@example.com", type: "sign-in" }),
        }),
      );
    // As if ten minutes went by for everyone, so only the daily limit can refuse.
    const tenMinutesPass = () => env.DB.prepare('UPDATE "rateLimit" SET "lastRequest" = "lastRequest" - 600000').run();
    // Asks this often in groups of five, ten minutes apart, and expects each to be answered.
    const askTimes = async (mailer: ReturnType<typeof createFakeMailer>, address: string, times: number) => {
      for (let i = 0; i < times; i++) {
        if (i % 5 === 0) await tenMinutesPass();
        expect((await ask(mailer, address)).status).toBe(200);
      }
    };
    const refusedForToday = async (res: Response) => {
      expect(res.status).toBe(429);
      expect(await res.json()).toMatchObject({ code: "TOO_MANY_EMAILS_TODAY" });
    };

    it("refuses the sixteenth code of the day, sends no email for it, and still answers another address", async () => {
      const mailer = createFakeMailer();
      const flooder = nextAddress();
      await askTimes(mailer, flooder, 15);
      await tenMinutesPass();
      await refusedForToday(await ask(mailer, flooder));
      expect(mailer.sent).toHaveLength(15);

      expect((await ask(mailer, nextAddress())).status).toBe(200);
      expect(mailer.sent).toHaveLength(16);
    });

    it("answers the address again from midnight UTC, and forgets the addresses of the day before", async () => {
      const mailer = createFakeMailer();
      const address = nextAddress();
      await askTimes(mailer, address, 15);
      const midnight = new Date(noon);
      midnight.setUTCHours(24, 0, 0, 0);
      vi.setSystemTime(midnight.getTime() - 1);
      await refusedForToday(await ask(mailer, address));
      vi.setSystemTime(midnight);
      await tenMinutesPass();
      expect((await ask(mailer, address)).status).toBe(200);
      expect(mailer.sent).toHaveLength(16);
      const { results } = await env.DB.prepare('SELECT * FROM "emailed_code_days"').all();
      expect(results).toEqual([{ day: midnight.toISOString().slice(0, 10), address, count: 1 }]);
    });

    it("sends no more than fifteen when many requests come at the same moment", async () => {
      const mailer = createFakeMailer();
      const address = nextAddress();
      await askTimes(mailer, address, 13);
      await tenMinutesPass();
      const all = await Promise.all(Array.from({ length: 12 }, () => ask(mailer, address)));
      expect(all.filter((res) => res.status === 200)).toHaveLength(2);
      expect(mailer.sent).toHaveLength(15);
    });

    it("does not count requests that the ten minute limit refuses", async () => {
      const mailer = createFakeMailer();
      const address = nextAddress();
      await askTimes(mailer, address, 5);
      for (let i = 0; i < 12; i++) {
        const res = await ask(mailer, address);
        expect(res.status).toBe(429);
        expect(await res.json()).not.toHaveProperty("code");
      }
      await askTimes(mailer, address, 10);
      await tenMinutesPass();
      await refusedForToday(await ask(mailer, address));
      expect(mailer.sent).toHaveLength(15);
    });

    it("counts one home's IPv6 addresses together, and its neighbour's apart", async () => {
      const mailer = createFakeMailer();
      for (let home = 1; home <= 15; home++) {
        await tenMinutesPass();
        expect((await ask(mailer, `2001:db8:0:1::${home}`)).status).toBe(200);
      }
      await tenMinutesPass();
      await refusedForToday(await ask(mailer, "2001:db8:0:1:ffff::1"));
      expect((await ask(mailer, "2001:db8:0:2::1")).status).toBe(200);
    });

    it("does not count Apple's reviewer, who is sent no email", async () => {
      const mailer = createFakeMailer();
      const address = nextAddress();
      for (let i = 0; i < 16; i++) {
        await tenMinutesPass();
        expect((await ask(mailer, address, { reviewCode: "123456" })).status).toBe(200);
      }
      expect((await ask(mailer, address)).status).toBe(200);
      expect(mailer.sent).toHaveLength(1);
    });
  });

  describe("Apple and Google from the phone", () => {
    // A token that is not a JWT at all, so checking it never reaches Apple's or Google's keys.
    const socialSignIn = (auth: ReturnType<typeof createAuth>, provider: string) =>
      auth.handler(
        new Request(`${base}/api/auth/sign-in/social`, {
          method: "POST",
          headers: headers(),
          body: JSON.stringify({ provider, idToken: { token: "not-a-real-token" } }),
        }),
      );
    const answer = async (res: Response) => ({
      status: res.status,
      code: ((await res.json()) as { code?: string }).code,
    });

    it("refuses Apple and Google when none of their details are set", async () => {
      const auth = createAuth(options(createFakeMailer()));
      for (const provider of ["apple", "google"]) {
        expect(await answer(await socialSignIn(auth, provider))).toEqual({ status: 404, code: "PROVIDER_NOT_FOUND" });
      }
    });

    it("refuses a provider that has only a secret", async () => {
      const auth = createAuth({
        ...options(createFakeMailer()),
        apple: { clientSecret: "apple-secret" },
        google: { clientSecret: "google-secret" },
      });
      for (const provider of ["apple", "google"]) {
        expect(await answer(await socialSignIn(auth, provider))).toEqual({ status: 404, code: "PROVIDER_NOT_FOUND" });
      }
    });

    it("checks the phone's token once a client id is set, and refuses a bad one", async () => {
      const auth = createAuth({
        ...options(createFakeMailer()),
        apple: { clientId: "co.uk.sidequest.signin", appBundleIdentifier: "co.uk.sidequest" },
        google: { clientId: "google-id.apps.googleusercontent.com" },
      });
      for (const provider of ["apple", "google"]) {
        expect(await answer(await socialSignIn(auth, provider))).toEqual({ status: 401, code: "INVALID_TOKEN" });
      }
    });

    it("takes Apple tokens made for the live app, the staging app and the client id", () => {
      expect(appleAudience({ clientId: "co.uk.sidequest.signin" })).toEqual([
        "co.uk.sidequest",
        "co.uk.sidequest.staging",
        "co.uk.sidequest.signin",
      ]);
      expect(appleAudience({ clientId: "web-id", appBundleIdentifier: "co.uk.other" })).toEqual([
        "co.uk.other",
        "co.uk.sidequest",
        "co.uk.sidequest.staging",
        "web-id",
      ]);
      expect(appleAudience({ clientId: "co.uk.sidequest", appBundleIdentifier: "co.uk.sidequest" })).toEqual([
        "co.uk.sidequest",
        "co.uk.sidequest.staging",
      ]);
    });
  });

  describe("Apple's reviewer", () => {
    const post = (auth: ReturnType<typeof createAuth>, path: string, body: object) =>
      auth.handler(
        new Request(`${base}/api/auth/email-otp/${path}`, {
          method: "POST",
          headers: headers(),
          body: JSON.stringify(body),
        }),
      );
    const askForCode = (auth: ReturnType<typeof createAuth>, email: string) =>
      post(auth, "send-verification-otp", { email, type: "sign-in" });
    const signIn = (auth: ReturnType<typeof createAuth>, email: string, otp: string) =>
      auth.handler(
        new Request(`${base}/api/auth/sign-in/email-otp`, {
          method: "POST",
          headers: headers(),
          body: JSON.stringify({ email, otp }),
        }),
      );

    it("sends no mail and signs in with the review code", async () => {
      const mailer = createFakeMailer();
      const auth = createAuth({ ...options(mailer), reviewCode: "123456" });
      expect((await askForCode(auth, reviewerEmail)).status).toBe(200);
      expect(mailer.sent).toHaveLength(0);
      const res = await signIn(auth, reviewerEmail, "123456");
      expect(res.status).toBe(200);
      expect(await res.json()).toMatchObject({ user: { email: reviewerEmail } });
    });

    it("stops accepting the fixed code after too many wrong tries, until a new code is asked for", async () => {
      const auth = createAuth({ ...options(createFakeMailer()), reviewCode: "123456" });
      await askForCode(auth, reviewerEmail);
      // Better Auth allows 3 attempts by default (allowedAttempts).
      for (let i = 0; i < 4; i++) {
        expect((await signIn(auth, reviewerEmail, "654321")).status).toBeGreaterThanOrEqual(400);
      }
      expect((await signIn(auth, reviewerEmail, "123456")).status).toBeGreaterThanOrEqual(400);
      await askForCode(auth, reviewerEmail);
      expect((await signIn(auth, reviewerEmail, "123456")).status).toBe(200);
    });

    // Better Auth counts wrong tries per emailed code, and a new code request starts the count again. The fixed code
    // is the same every time, so the reviewer address keeps its own count per code value, in D1.
    const wrongTries = async (auth: ReturnType<typeof createAuth>, tries: number, via = "sign-in") => {
      for (let done = 0; done < tries; ) {
        await askForCode(auth, reviewerEmail);
        for (let i = 0; i < 3 && done < tries; i++, done++) {
          const res =
            via === "sign-in"
              ? await signIn(auth, reviewerEmail, "654321")
              : await post(auth, "check-verification-otp", { email: reviewerEmail, type: "sign-in", otp: "654321" });
          expect(res.status).toBeGreaterThanOrEqual(400);
        }
      }
    };

    it("stops the fixed code after 10 wrong tries in all, however often a new code is asked for", async () => {
      const mailer = createFakeMailer();
      const auth = createAuth({ ...options(mailer), reviewCode: "246810" });
      await wrongTries(auth, 9);
      await askForCode(auth, reviewerEmail);
      expect((await signIn(auth, reviewerEmail, "246810")).status).toBe(200);
      await wrongTries(auth, 1);
      await askForCode(auth, reviewerEmail);
      expect((await signIn(auth, reviewerEmail, "246810")).status).toBeGreaterThanOrEqual(400);
      // Nothing is mailed: the random code that replaces it goes to nobody.
      expect(mailer.sent).toHaveLength(0);
    });

    it("counts wrong tries on every route that takes a code, and refuses the code on all of them once stopped", async () => {
      const auth = createAuth({ ...options(createFakeMailer()), reviewCode: "135791" });
      await wrongTries(auth, 5);
      await wrongTries(auth, 5, "check");
      const res = await post(auth, "check-verification-otp", { email: reviewerEmail, type: "sign-in", otp: "135791" });
      expect(res.status).toBeGreaterThanOrEqual(400);
      // A code that was already issued is refused too, without asking for a new one.
      expect((await signIn(auth, reviewerEmail, "135791")).status).toBeGreaterThanOrEqual(400);
    });

    it("lets a new review code sign in again, and counts nobody else's wrong tries", async () => {
      const old = createAuth({ ...options(createFakeMailer()), reviewCode: "246812" });
      await wrongTries(old, 10);
      await askForCode(old, reviewerEmail);
      expect((await signIn(old, reviewerEmail, "246812")).status).toBeGreaterThanOrEqual(400);
      const fresh = createAuth({ ...options(createFakeMailer()), reviewCode: "246813" });
      await askForCode(fresh, reviewerEmail);
      expect((await signIn(fresh, reviewerEmail, "246813")).status).toBe(200);
      const before = await env.DB.prepare("SELECT COUNT(*) AS n FROM reviewer_code_tries").first<{ n: number }>();
      await askForCode(fresh, "person@example.com");
      for (let i = 0; i < 3; i++) await signIn(fresh, "person@example.com", "000000");
      const after = await env.DB.prepare("SELECT COUNT(*) AS n FROM reviewer_code_tries").first<{ n: number }>();
      expect(after?.n).toBe(before?.n);
    });

    it("keys the tries on an HMAC: not the SHA-256 of the code, and different for another secret", async () => {
      const keyFor = async (secret: string, code: string) => {
        await env.DB.prepare("DELETE FROM reviewer_code_tries").run();
        const auth = createAuth({ ...options(createFakeMailer()), secret, reviewCode: code });
        await wrongTries(auth, 1);
        const row = await env.DB.prepare("SELECT codeHash FROM reviewer_code_tries").first<{ codeHash: string }>();
        return row?.codeHash;
      };
      const plain = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("246814"));
      const sha = [...new Uint8Array(plain)].map((b) => b.toString(16).padStart(2, "0")).join("");
      const first = await keyFor("secret-one-secret-one-secret-one-0000", "246814");
      const second = await keyFor("secret-two-secret-two-secret-two-0000", "246814");
      expect(first).toBeTruthy();
      expect(first).not.toBe(sha);
      expect(first).not.toContain("246814");
      expect(second).not.toBe(first);
    });

    it("matches the address without regard to case", async () => {
      const mailer = createFakeMailer();
      const auth = createAuth({ ...options(mailer), reviewCode: "123456" });
      await askForCode(auth, reviewerEmail.toUpperCase());
      expect(mailer.sent).toHaveLength(0);
      expect((await signIn(auth, reviewerEmail.toUpperCase(), "123456")).status).toBe(200);
    });

    it("refuses a wrong code", async () => {
      const auth = createAuth({ ...options(createFakeMailer()), reviewCode: "123456" });
      await askForCode(auth, reviewerEmail);
      const res = await signIn(auth, reviewerEmail, "654321");
      expect(res.status).toBeGreaterThanOrEqual(400);
    });

    it("mails the reviewer address like anyone when there is no review code", async () => {
      const mailer = createFakeMailer();
      const auth = createAuth(options(mailer));
      await askForCode(auth, reviewerEmail);
      expect(mailer.sent).toHaveLength(1);
      expect(mailer.sent[0]?.text).toMatch(/\b\d{6}\b/);
    });

    it("ignores a review code that is not six digits", async () => {
      const mailer = createFakeMailer();
      const auth = createAuth({ ...options(mailer), reviewCode: "12ab" });
      await askForCode(auth, reviewerEmail);
      expect(mailer.sent).toHaveLength(1);
    });

    it("does not give other addresses the review code", async () => {
      const mailer = createFakeMailer();
      const auth = createAuth({ ...options(mailer), reviewCode: "123456" });
      await askForCode(auth, "person@example.com");
      expect(mailer.sent).toHaveLength(1);
      expect(mailer.sent[0]?.text).toMatch(/\b\d{6}\b/);
    });
  });
});
