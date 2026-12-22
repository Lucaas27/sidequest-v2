import { describe, expect, it } from "vitest";
import { signInOptions } from "./sign-in.logic.ts";

const everything = {
  AUTH_ENABLED: "true",
  APPLE_CLIENT_ID: "apple-id",
  APPLE_CLIENT_SECRET: "apple-secret",
  GOOGLE_CLIENT_ID: "google-id",
  GOOGLE_CLIENT_SECRET: "google-secret",
};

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

  it("offers email only with a mailer, and Apple or Google only with both their id and secret", () => {
    expect(signInOptions(everything, true)).toEqual({ enabled: true, email: true, apple: true, google: true });
    expect(signInOptions({ AUTH_ENABLED: "true", APPLE_CLIENT_ID: "x", GOOGLE_CLIENT_SECRET: "y" }, false)).toEqual({
      enabled: true,
      email: false,
      apple: false,
      google: false,
    });
  });
});
