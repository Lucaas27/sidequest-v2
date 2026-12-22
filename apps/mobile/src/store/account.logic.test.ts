import type { SignInOptions } from "@app/shared";
import { accountStatus, settleAccount } from "./account.logic";

const on: SignInOptions = { enabled: true, email: true, apple: false, google: false };
const off: SignInOptions = { enabled: false, email: false, apple: false, google: false };

test("accounts are off without options or with sign-in off, else signed in only with an address", () => {
  expect(accountStatus(null, null)).toBe("off");
  expect(accountStatus(off, "sam@example.com")).toBe("off");
  expect(accountStatus(on, null)).toBe("signed-out");
  expect(accountStatus(on, "sam@example.com")).toBe("signed-in");
});

test("a fresh answer wins over what was kept", () => {
  const kept = { options: on, email: "old@example.com" };
  expect(settleAccount(kept, on, { known: true, value: "sam@example.com" })).toEqual({
    options: on,
    email: "sam@example.com",
  });
  expect(settleAccount(kept, on, { known: true, value: null })).toEqual({ options: on, email: null });
  expect(settleAccount(kept, off, { known: false })).toEqual({ options: off, email: null });
});

test("with no answer, the kept options and address stand", () => {
  const kept = { options: on, email: "sam@example.com" };
  expect(settleAccount(kept, null, { known: false })).toEqual(kept);
  expect(settleAccount(kept, on, { known: false })).toEqual(kept);
  expect(settleAccount(null, null, { known: false })).toBeNull();
  expect(settleAccount(null, on, { known: false })).toEqual({ options: on, email: null });
});
