import { KeptAccount, type SignInOptions } from "@app/shared";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import * as auth from "../auth/auth";
import { type AccountStatus, accountStatus, keptAccountKey, offeredProviders, settleAccount } from "./account.logic";

export type { AuthError, Provider } from "../auth/auth";

export type Account = {
  status: AccountStatus;
  // The signed-in address, else null.
  email: string | null;
  // Which ways to sign in the server offers, or null before it has answered (or with no server address).
  options: SignInOptions | null;
  // The Continue with buttons to show: what the server offers and this phone can do.
  providers: readonly auth.Provider[];
  // False until the server has answered, or the phone has given up and used what it kept.
  checked: boolean;
  // Each gives null when it worked, or why it did not.
  sendLink: (email: string) => Promise<auth.AuthError | null>;
  signInWithCode: (email: string, code: string) => Promise<auth.AuthError | null>;
  signInWithApple: () => Promise<auth.AuthError | null>;
  signInWithGoogle: () => Promise<auth.AuthError | null>;
  signOut: () => Promise<auth.AuthError | null>;
  // Deletes the account for good, then signs the phone out. When it did not work the person stays signed in.
  deleteAccount: () => Promise<auth.AuthError | null>;
};

// What the server must offer when an emailed code has just worked and it has not said more yet.
const emailOnly: SignInOptions = { enabled: true, email: true, apple: false, google: false };

const AccountContext = createContext<Account | null>(null);

async function readKept(): Promise<KeptAccount | null> {
  try {
    const raw = await AsyncStorage.getItem(keptAccountKey);
    if (!raw) return null;
    const kept = KeptAccount.safeParse(JSON.parse(raw));
    return kept.success ? kept.data : null;
  } catch (error: unknown) {
    console.warn("Could not read the kept account.", error);
    return null;
  }
}

function keep(account: KeptAccount | null) {
  if (!account) return;
  AsyncStorage.setItem(keptAccountKey, JSON.stringify(account)).catch((error: unknown) => {
    console.warn("Could not keep the account on the phone.", error);
  });
}

// The one place screens learn whether someone is signed in. Without a server address (EXPO_PUBLIC_API_URL)
// accounts are off and nothing is asked over the network.
export function AccountProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<KeptAccount | null>(null);
  // Read here, not once at load, so tests can set it. Metro writes the value in when it bundles.
  const hasServer = Boolean(process.env.EXPO_PUBLIC_API_URL);
  const [checked, setChecked] = useState(!hasServer);
  const current = useRef<KeptAccount | null>(null);
  // Set once the person signs in or out here; it wins over an answer to the check at start that comes later.
  const chosen = useRef<{ email: string | null } | null>(null);

  const settle = useCallback((next: KeptAccount | null) => {
    current.current = next;
    setAccount(next);
    keep(next);
  }, []);

  useEffect(() => {
    if (!hasServer) return;
    let cancelled = false;
    (async () => {
      const kept = await readKept();
      if (cancelled) return;
      // What was kept shows straight away, so a slow server does not make a signed-in person look signed out.
      if (kept && !chosen.current) {
        current.current = kept;
        setAccount(kept);
      }
      const options = await auth.signInOptions();
      const known = options.ok ? options.value : null;
      const email = known?.enabled ? await auth.session() : null;
      if (cancelled) return;
      const answer = chosen.current ? chosen.current.email : email?.ok ? email.value : undefined;
      settle(
        settleAccount(
          current.current ?? kept,
          known,
          answer === undefined ? { known: false } : { known: true, value: answer },
        ),
      );
      setChecked(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [hasServer, settle]);

  const sendLink = useCallback(async (email: string) => {
    const sent = await auth.sendLink(email);
    return sent.ok ? null : sent.error;
  }, []);

  const settleSignIn = useCallback(
    (signedIn: auth.AuthResult<{ email: string }>) => {
      if (!signedIn.ok) return signedIn.error;
      chosen.current = { email: signedIn.value.email };
      // The link in the email can open the app from closed, before the server has said what it offers.
      const options = current.current?.options;
      settle({ options: options?.enabled ? options : emailOnly, email: signedIn.value.email });
      return null;
    },
    [settle],
  );

  const signInWithCode = useCallback(
    async (email: string, code: string) => settleSignIn(await auth.signInWithCode(email, code)),
    [settleSignIn],
  );
  const signInWithApple = useCallback(async () => settleSignIn(await auth.signInWithApple()), [settleSignIn]);
  const signInWithGoogle = useCallback(async () => settleSignIn(await auth.signInWithGoogle()), [settleSignIn]);

  // Only who is signed in changes; what the phone has saved and chosen stays.
  const forget = useCallback(() => {
    chosen.current = { email: null };
    const options = current.current?.options;
    if (options) settle({ options, email: null });
  }, [settle]);

  const signOut = useCallback(async () => {
    const out = await auth.signOut();
    // The phone forgets its session either way, so it is signed out even if the server did not hear.
    forget();
    return out.ok ? null : out.error;
  }, [forget]);

  const deleteAccount = useCallback(async () => {
    const deleted = await auth.deleteAccount();
    if (!deleted.ok) return deleted.error;
    forget();
    return null;
  }, [forget]);

  const value = useMemo<Account>(() => {
    const options = account?.options ?? null;
    const email = account?.email ?? null;
    const status = accountStatus(options, email);
    return {
      status,
      email: status === "signed-in" ? email : null,
      options,
      providers: offeredProviders(options, auth.canUse),
      checked,
      sendLink,
      signInWithCode,
      signInWithApple,
      signInWithGoogle,
      signOut,
      deleteAccount,
    };
  }, [account, checked, sendLink, signInWithCode, signInWithApple, signInWithGoogle, signOut, deleteAccount]);
  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}

export function useAccount(): Account {
  const account = useContext(AccountContext);
  if (!account) throw new Error("useAccount must be used inside AccountProvider");
  return account;
}
