import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { AppState } from "react-native";
import { type AuthError, setWeeklyEmail, weeklyEmail } from "../../auth/auth";
import { useAccount } from "../../store/account";
import { useListings } from "../../store/listings";
import { type WeeklyEmailPreview, weeklyEmailPreviews, weeklyEmailProblem, weeklyEmailText } from "./profile.logic";

export type WeeklyEmailView = {
  on: boolean;
  note: string;
  // Why the last read or change did not work, else null.
  problem: string | null;
  // True when signed out: the switch is drawn faded, and a tap asks to sign in.
  needsAccount: boolean;
};

// What the server last said for one person. There is none until the first read has answered.
type Answered = { who: string; on: boolean; problem: AuthError | null };
type Call = { who: string; kind: "read" | "change" };

// The Weekly email switch. The choice is kept only on the server, because the link in an email can turn it off too.
// preview: the developer screen shows one fixed state (?weeklyEmail=...); taps there only move between on and off.
export function useWeeklyEmail(
  preview: WeeklyEmailPreview | null,
  openSignIn: () => void,
): { view: WeeklyEmailView; set: (on: boolean) => void } {
  const { email } = useAccount();
  const { town } = useListings();
  const router = useRouter();
  const [answered, setAnswered] = useState<Answered | null>(null);
  // The newest call still being waited for. The answer to an older one changes nothing.
  const waiting = useRef<Call | null>(null);

  const read = useCallback(async () => {
    if (!email || preview) return;
    if (waiting.current?.who === email && waiting.current.kind === "change") return;
    const call: Call = { who: email, kind: "read" };
    waiting.current = call;
    const got = await weeklyEmail();
    if (waiting.current !== call) return;
    waiting.current = null;
    setAnswered((last) => {
      if (got.ok) return { who: email, on: got.value, problem: null };
      // A later read that fails leaves what is already known.
      return last?.who === email ? last : { who: email, on: false, problem: got.error };
    });
  }, [email, preview]);

  // Each time Profile is opened, someone signs in on it, or the app comes back to it.
  useFocusEffect(
    useCallback(() => {
      void read();
      const sub = AppState.addEventListener("change", (s) => {
        if (s === "active") void read();
      });
      return () => sub.remove();
    }, [read]),
  );

  const known = answered?.who === email ? answered : null;

  const change = async (on: boolean) => {
    if (!email) return openSignIn();
    if (!known || !town || waiting.current?.kind === "change") return;
    const call: Call = { who: email, kind: "change" };
    waiting.current = call;
    setAnswered({ who: email, on, problem: null });
    const sent = await setWeeklyEmail({ on, townSlug: town.slug });
    if (waiting.current !== call) return;
    waiting.current = null;
    setAnswered(
      sent.ok ? { who: email, on: sent.value, problem: null } : { who: email, on: known.on, problem: sent.error },
    );
  };

  if (preview) {
    const shown = weeklyEmailPreviews[preview];
    return {
      view: {
        on: shown.on,
        note: weeklyEmailText({ town: town?.name }),
        problem: shown.problem && weeklyEmailProblem(shown.problem),
        needsAccount: false,
      },
      set: (on) => router.setParams({ weeklyEmail: on ? "on" : "off" }),
    };
  }
  return {
    view: {
      on: known?.on ?? false,
      note: weeklyEmailText(email ? { town: town?.name } : null),
      problem: known?.problem ? weeklyEmailProblem(known.problem) : null,
      needsAccount: !email,
    },
    set: (on) => void change(on),
  };
}
