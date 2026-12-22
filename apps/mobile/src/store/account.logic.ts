import type { KeptAccount, SignInOptions } from "@app/shared";
import type { Provider } from "../auth/auth";

export type AccountStatus = "off" | "signed-out" | "signed-in";

// Where the phone keeps the last options and the signed-in address, for when the network is gone.
export const keptAccountKey = "sidequest.account.v1";

// Accounts are off until the server says sign-in is on; then signed in only with an address.
export function accountStatus(options: SignInOptions | null, email: string | null): AccountStatus {
  if (!options?.enabled) return "off";
  return email ? "signed-in" : "signed-out";
}

// The Continue with buttons to show, in order: on at the server, and possible on this phone. Apple comes first, as Apple
// asks for on iPhones.
export function offeredProviders(options: SignInOptions | null, canUse: (provider: Provider) => boolean): Provider[] {
  if (!options?.enabled) return [];
  return (["apple", "google"] as const).filter((provider) => options[provider] && canUse(provider));
}

// What the phone knows after asking the server. A step that got no answer falls back on what was kept before.
export function settleAccount(
  kept: KeptAccount | null,
  options: SignInOptions | null,
  email: { known: true; value: string | null } | { known: false },
): KeptAccount | null {
  const known = options ?? kept?.options ?? null;
  if (!known) return null;
  if (!known.enabled) return { options: known, email: null };
  if (email.known) return { options: known, email: email.value };
  return { options: known, email: kept?.options.enabled ? kept.email : null };
}
