import type { SignInOptions } from "@app/shared";

type SignInEnv = {
  AUTH_ENABLED?: string;
  APPLE_CLIENT_ID?: string;
  APPLE_CLIENT_SECRET?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
};

// Which ways to sign in work. Everything is off unless AUTH_ENABLED is exactly "true".
export function signInOptions(env: SignInEnv, hasMailer: boolean): SignInOptions {
  const enabled = env.AUTH_ENABLED === "true";
  return {
    enabled,
    email: enabled && hasMailer,
    apple: enabled && Boolean(env.APPLE_CLIENT_ID && env.APPLE_CLIENT_SECRET),
    google: enabled && Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
  };
}
