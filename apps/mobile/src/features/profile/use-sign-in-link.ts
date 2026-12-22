import { SignInLink } from "@app/shared";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { useAccount } from "../../store/account";
import { linkResult } from "./profile.logic";

// Signs in with what the emailed link carried, then goes to Profile, which says how it went.
// waitOnly: the developer screen shows the wait itself, and nothing is sent.
export function useSignInLink(query: { email?: unknown; code?: unknown }, waitOnly = false): void {
  const { signInWithCode } = useAccount();
  const router = useRouter();
  const parsed = SignInLink.safeParse({ email: query.email, code: query.code });
  const email = parsed.success ? parsed.data.email : null;
  const code = parsed.success ? parsed.data.code : null;

  useEffect(() => {
    if (waitOnly) return;
    let left = false;
    (async () => {
      const link = email !== null && code !== null ? { email, code } : null;
      const error = link ? await signInWithCode(link.email, link.code) : null;
      // Goes back to the Profile that is already open, if there is one, instead of stacking a second.
      if (!left) router.dismissTo({ pathname: "/profile", params: linkResult(link, error) });
    })();
    return () => {
      left = true;
    };
  }, [email, code, waitOnly, signInWithCode, router]);
}
