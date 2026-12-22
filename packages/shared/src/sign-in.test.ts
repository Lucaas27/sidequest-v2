import { expect, test } from "vitest";
import { appSignInUrl, KeptAccount, SessionReply, SignInLink, SignInOptions, signInPageUrl } from "./index.ts";

test("SignInOptions says which ways to sign in are on", () => {
  expect(SignInOptions.safeParse({ enabled: false, email: false, apple: false, google: false }).success).toBe(true);
  expect(SignInOptions.safeParse({ enabled: true, email: true, apple: false, google: true }).success).toBe(true);
  expect(SignInOptions.safeParse({ enabled: "true", email: true, apple: false, google: true }).success).toBe(false);
  expect(SignInOptions.safeParse({ enabled: true }).success).toBe(false);
});

test("SignInLink is an address and a 6-digit code", () => {
  expect(SignInLink.safeParse({ email: "person@example.com", code: "123456" }).success).toBe(true);
  expect(SignInLink.safeParse({ email: "person@example.com", code: "12345" }).success).toBe(false);
  expect(SignInLink.safeParse({ email: "person@example.com", code: "12345a" }).success).toBe(false);
  expect(SignInLink.safeParse({ email: "not an address", code: "123456" }).success).toBe(false);
});

test("signInPageUrl points at the open page on the given origin, with the address and code", () => {
  const url = new URL(signInPageUrl("https://api.example.com", { email: "a+b@example.com", code: "012345" }));
  expect(url.origin + url.pathname).toBe("https://api.example.com/sign-in/open");
  expect(url.searchParams.get("email")).toBe("a+b@example.com");
  expect(url.searchParams.get("code")).toBe("012345");
});

test("appSignInUrl opens the app's sign-in with the address and code", () => {
  const link = appSignInUrl("sidequest-v2", { email: "a+b@example.com", code: "012345" });
  expect(link.startsWith("sidequest-v2://sign-in?")).toBe(true);
  const query = new URLSearchParams(link.split("?")[1]);
  expect(query.get("email")).toBe("a+b@example.com");
  expect(query.get("code")).toBe("012345");
});

test("KeptAccount is the last options and the signed-in address, or none", () => {
  const options = { enabled: true, email: true, apple: false, google: false };
  expect(KeptAccount.safeParse({ options, email: "person@example.com" }).success).toBe(true);
  expect(KeptAccount.safeParse({ options, email: null }).success).toBe(true);
  expect(KeptAccount.safeParse({ options, email: "not an address" }).success).toBe(false);
  expect(KeptAccount.safeParse({ email: null }).success).toBe(false);
});

test("SessionReply is the signed-in person's address, or null when nobody is signed in", () => {
  expect(
    SessionReply.parse({ session: { id: "s" }, user: { id: "u", email: "person@example.com", name: "" } }),
  ).toEqual({
    user: { email: "person@example.com" },
  });
  expect(SessionReply.parse(null)).toBeNull();
  expect(SessionReply.safeParse({ user: {} }).success).toBe(false);
});
