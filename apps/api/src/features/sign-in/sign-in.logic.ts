import type { SignInOptions } from "@app/shared";

type SignInEnv = {
  AUTH_ENABLED?: string;
  BETTER_AUTH_SECRET?: string;
  APPLE_CLIENT_ID?: string;
  APPLE_CLIENT_SECRET?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
};

// Which ways to sign in work. Everything is off unless AUTH_ENABLED is exactly "true" and the
// sign-in secret is set, as in createAuth.
export function signInOptions(env: SignInEnv, hasMailer: boolean): SignInOptions {
  const enabled = env.AUTH_ENABLED === "true" && Boolean(env.BETTER_AUTH_SECRET);
  return {
    enabled,
    email: enabled && hasMailer,
    // A client id is enough: the phone's idToken is checked against it, the secret is only for the web flow.
    apple: enabled && Boolean(env.APPLE_CLIENT_ID),
    google: enabled && Boolean(env.GOOGLE_CLIENT_ID),
  };
}
