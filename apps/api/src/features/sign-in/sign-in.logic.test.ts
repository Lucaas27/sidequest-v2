import { describe, expect, it } from "vitest";
import { signInOptions } from "./sign-in.logic.ts";

const everything = {
  AUTH_ENABLED: "true",
  BETTER_AUTH_SECRET: "auth-secret",
  APPLE_CLIENT_ID: "apple-id",
  APPLE_CLIENT_SECRET: "apple-secret",
  GOOGLE_CLIENT_ID: "google-id",
  GOOGLE_CLIENT_SECRET: "google-secret",
};

const on = { AUTH_ENABLED: "true", BETTER_AUTH_SECRET: "auth-secret" };

describe("signInOptions", () => {
  it("is all off unless AUTH_ENABLED is exactly 'true'", () => {
    for (const AUTH_ENABLED of [undefined, "false", "TRUE", "1", " true"]) {
      expect(signInOptions({ ...everything, AUTH_ENABLED }, true)).toEqual({
        enabled: false,
        email: false,
        apple: false,
        google: false,
      });
    }
  });

  it("is all off without the sign-in secret, because the server then refuses every sign-in", () => {
    for (const BETTER_AUTH_SECRET of [undefined, ""]) {
      expect(signInOptions({ ...everything, BETTER_AUTH_SECRET }, true)).toEqual({
        enabled: false,
        email: false,
        apple: false,
        google: false,
      });
    }
  });

  it("offers email only with a mailer", () => {
    expect(signInOptions(everything, true)).toEqual({ enabled: true, email: true, apple: true, google: true });
    expect(signInOptions(everything, false).email).toBe(false);
  });

  it("says Apple and Google are off when none of their details are set", () => {
    expect(signInOptions(on, true)).toEqual({
      enabled: true,
      email: true,
      apple: false,
      google: false,
    });
  });

  it("says Apple or Google is on once its client id is set, even without a secret", () => {
    expect(signInOptions({ ...on, APPLE_CLIENT_ID: "x" }, true)).toMatchObject({
      apple: true,
      google: false,
    });
    expect(signInOptions({ ...on, GOOGLE_CLIENT_ID: "y" }, true)).toMatchObject({
      apple: false,
      google: true,
    });
  });

  it("does not count a secret without its client id", () => {
    expect(signInOptions({ ...on, APPLE_CLIENT_SECRET: "x", GOOGLE_CLIENT_SECRET: "y" }, true)).toMatchObject({
      apple: false,
      google: false,
    });
  });
});
