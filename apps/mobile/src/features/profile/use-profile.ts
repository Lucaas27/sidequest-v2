import {
  chooseFilter,
  type FilterGroup,
  type FilterKey,
  type FilterOption,
  filterChoices,
  filterSummary,
  pickTown,
  reminderChoices,
  remindersOffText,
  setFamilyFirst,
  setFilters,
  setReminderHours,
  type TownChoice,
  townChoices,
} from "@app/shared";
import { useNavigation, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Linking } from "react-native";
import { type AuthError, type Provider, useAccount } from "../../store/account";
import { useListings } from "../../store/listings";
import { useMyLocation } from "../../store/location";
import { usePhoneState } from "../../store/phone-state";
import { useReminders } from "../../store/reminders";
import {
  type AccountPreview,
  aboutLinks,
  accountPreviews,
  codeDigits,
  type DeleteSheetView,
  type DeleteStep,
  deleteSheet,
  emptySignIn,
  type LinkParams,
  linkedForm,
  moodsText,
  previewEmail,
  reminderText,
  type SignInForm,
  type SignInPreview,
  type SignInSheetView,
  signInCheck,
  signInPreviews,
  signInSheet,
  type WeeklyEmailPreview,
} from "./profile.logic";
import { useWeeklyEmail, type WeeklyEmailView } from "./use-weekly-email";

// The filter groups Profile changes (time and the day stay on Explore), plus the reminder hours.
type ProfileFilterKey = Extract<FilterKey, "budget" | "distance" | "mood">;
type OpenSheet =
  | { kind: "none" }
  | { kind: "town" }
  | { kind: "filter"; key: ProfileFilterKey }
  | { kind: "reminder" }
  | { kind: "sign-in" }
  | { kind: "delete" }
  | { kind: "money" };

// The reminder hours, shown in the same sheet as the filters.
type ChoiceGroup = { key: string; title: string; multi: boolean; options: FilterOption[] };

export type ProfileView = {
  // Who is signed in and the words on the sign-out link, or null to show the join panel.
  signedIn: { email: string; signOut: string } | null;
  town: string;
  useLocation: boolean;
  locationNote: string;
  budget: string;
  distance: string;
  moods: string;
  familyFirst: boolean;
  weeklyEmail: WeeklyEmailView;
  reminder: string;
  // The note under Saved reminders when the phone refuses notifications, else null.
  remindersOff: string | null;
  hasLinks: { privacy: boolean; help: boolean };
  townSheet: { open: boolean; towns: TownChoice[] };
  filterSheet: { open: boolean; title: string; groups: FilterGroup[] };
  reminderSheet: { open: boolean; groups: ChoiceGroup[] };
  signInSheet: SignInSheetView & { open: boolean };
  deleteSheet: DeleteSheetView & { open: boolean };
  moneySheetOpen: boolean;
};

export type ProfileActions = {
  openSignIn: () => void;
  typeSignIn: (text: string) => void;
  submitSignIn: () => void;
  continueWith: (provider: Provider) => void;
  backToEmail: () => void;
  closeSignIn: () => void;
  signOut: () => void;
  openDelete: () => void;
  deleteAccount: () => void;
  closeDelete: () => void;
  openTowns: () => void;
  pickTown: (slug: string) => void;
  setUseLocation: (on: boolean) => void;
  openFilter: (key: ProfileFilterKey) => void;
  chooseFilter: (key: string, value: string) => void;
  setFamilyFirst: (on: boolean) => void;
  setWeeklyEmail: (on: boolean) => void;
  openReminders: () => void;
  chooseReminder: (value: string) => void;
  openSettings: () => void;
  openMoney: () => void;
  openPrivacy: () => void;
  openHelp: () => void;
  closeSheet: () => void;
};

type SignedInActions = Pick<ProfileActions, "signOut" | "openDelete" | "deleteAccount" | "closeDelete">;

// The sign-in sheet's steps. Whether someone is signed in comes only from useAccount().
// linked: how the emailed link went, from Profile's address, when it was opened by one.
// preview: the developer screen shows one fixed state of the sheet (?signIn=...), where only closing does anything.
function useSignIn(
  preview: SignInPreview | null,
  linked: LinkParams,
  sheetOpen: boolean,
  openSheet: () => void,
  closeSheet: () => void,
) {
  const account = useAccount();
  const router = useRouter();
  const navigation = useNavigation();
  const [form, setForm] = useState<SignInForm>(emptySignIn);
  // The call being waited for. Closing the sheet or starting again drops it, so a late answer changes nothing.
  const waiting = useRef<symbol | null>(null);
  const view = preview ? signInPreviews[preview] : signInSheet(account, form);

  const reset = (next: SignInForm) => {
    waiting.current = null;
    setForm(next);
  };
  // Opens the sheet for the link, then clears the address so the same link can be tapped again and no code stays in it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs once for each address, not on every render.
  useEffect(() => {
    const form = linkedForm(linked);
    if (!form) return;
    reset(form);
    openSheet();
    // Profile's own setParams: just after the link, router.setParams does not reach this screen.
    navigation.setParams({ link: undefined, email: undefined, code: undefined } as never);
  }, [linked.link, linked.email, linked.code]);

  const close = () => {
    reset(emptySignIn);
    closeSheet();
    if (preview) router.setParams({ signIn: undefined });
  };

  // Waits for one call, then shows `done`, or what went wrong. Cancelling puts the sheet back as it was.
  const attempt = async (sent: SignInForm, run: () => Promise<AuthError | null>, done: SignInForm) => {
    const call = Symbol("sign-in");
    waiting.current = call;
    setForm({ ...sent, busy: true });
    const error = await run();
    if (waiting.current !== call) return;
    if (error === "cancelled") reset(form);
    else reset(error ? { ...sent, problem: error } : done);
  };

  const send = async () => {
    if (waiting.current) return;
    const problem = signInCheck(form);
    if (problem) return setForm({ ...form, way: "email", problem });
    const sent: SignInForm = { ...form, way: "email", email: form.email.trim(), problem: null };
    if (sent.step === "email") {
      await attempt(sent, () => account.sendLink(sent.email), { ...sent, step: "code", code: "" });
    } else {
      await attempt(sent, () => account.signInWithCode(sent.email, sent.code), emptySignIn);
    }
  };

  const continueWith = async (provider: Provider) => {
    if (preview || waiting.current) return;
    const run = provider === "apple" ? account.signInWithApple : account.signInWithGoogle;
    await attempt({ ...form, way: provider, problem: null }, run, emptySignIn);
  };

  return {
    view: { ...view, open: sheetOpen || preview !== null },
    type: (text: string) => {
      if (preview || waiting.current) return;
      setForm((f) => ({ ...f, problem: null, ...(f.step === "email" ? { email: text } : { code: codeDigits(text) }) }));
    },
    submit: () => {
      if (view.kind !== "email" && view.kind !== "code") close();
      else if (!preview) void send();
    },
    continueWith: (provider: Provider) => void continueWith(provider),
    back: () => {
      if (!preview) reset({ ...emptySignIn, email: form.email });
    },
    close,
  };
}

// The signed-in panel, signing out and deleting the account.
// preview: the developer screen shows one fixed state (?account=...); taps there only move between states.
function useSignedIn(
  preview: AccountPreview | null,
  sheetOpen: boolean,
  openSheet: () => void,
  closeSheet: () => void,
): { view: Pick<ProfileView, "signedIn" | "deleteSheet">; actions: SignedInActions } {
  const account = useAccount();
  const router = useRouter();
  const [step, setStep] = useState<DeleteStep>("ask");
  const [signingOut, setSigningOut] = useState(false);
  // True from the first tap until the server's answer, so a second tap in the same moment sends nothing.
  const waiting = useRef(false);

  if (preview) {
    const show = (next: AccountPreview | undefined) => () => router.setParams({ account: next });
    const shown = accountPreviews[preview].delete;
    return {
      view: {
        signedIn: { email: previewEmail, signOut: "Sign out" },
        deleteSheet: { ...deleteSheet(shown ?? "ask"), open: shown !== null },
      },
      actions: {
        signOut: () => router.setParams({ account: undefined, weeklyEmail: undefined }),
        openDelete: show("delete"),
        deleteAccount: () => {},
        closeDelete: show("signed-in"),
      },
    };
  }

  const once = async (call: () => Promise<void>) => {
    if (waiting.current) return;
    waiting.current = true;
    await call();
    waiting.current = false;
  };

  return {
    view: {
      signedIn: account.email ? { email: account.email, signOut: signingOut ? "Signing out…" : "Sign out" } : null,
      deleteSheet: { ...deleteSheet(step), open: sheetOpen && account.email !== null },
    },
    actions: {
      signOut: () =>
        void once(async () => {
          setSigningOut(true);
          // An error only means the server did not hear; the phone is signed out either way.
          await account.signOut();
          setSigningOut(false);
        }),
      openDelete: () => {
        if (!waiting.current) setStep("ask");
        openSheet();
      },
      deleteAccount: () =>
        void once(async () => {
          setStep("deleting");
          const error = await account.deleteAccount();
          setStep(error ?? "ask");
          // The sheet may have been closed while waiting; a failure must still be seen.
          if (error) openSheet();
          else closeSheet();
        }),
      closeDelete: closeSheet,
    },
  };
}

// remindersOffForced: the developer screen shows the refused-notifications note (?reminders=off).
export function useProfile(
  remindersOffForced = false,
  preview: SignInPreview | null = null,
  linked: LinkParams = {},
  accountShown: AccountPreview | null = null,
  weeklyEmailShown: WeeklyEmailPreview | null = null,
): { view: ProfileView; actions: ProfileActions } {
  const { state, update } = usePhoneState();
  const reminders = useReminders();
  const { towns, town } = useListings();
  const location = useMyLocation();
  const [sheet, setSheet] = useState<OpenSheet>({ kind: "none" });
  const close = () => setSheet({ kind: "none" });
  const openSignIn = () => setSheet({ kind: "sign-in" });
  const signIn = useSignIn(preview, linked, sheet.kind === "sign-in", openSignIn, close);
  const signedIn = useSignedIn(
    accountShown,
    sheet.kind === "delete",
    () => setSheet({ kind: "delete" }),
    // Only its own sheet: another may have been opened while the server was slow.
    () => setSheet((s) => (s.kind === "delete" ? { kind: "none" } : s)),
  );
  // The made-up signed-in page has no account to ask, so its switch is off unless the address says otherwise.
  const weekly = useWeeklyEmail(weeklyEmailShown ?? (accountShown ? "off" : null), openSignIn);
  const summary = filterSummary(state.filters);
  const links = aboutLinks(process.env.EXPO_PUBLIC_API_URL);
  const filterGroup = sheet.kind === "filter" ? filterChoices(state.filters).find((g) => g.key === sheet.key) : null;

  const view: ProfileView = {
    ...signedIn.view,
    town: town?.name ?? "",
    useLocation: state.useLocation,
    locationNote: location.note,
    budget: summary.budget.text,
    distance: summary.distance.text,
    moods: moodsText(state.filters),
    familyFirst: state.filters.familyFirst,
    weeklyEmail: weekly.view,
    reminder: reminderText(state.reminderHours),
    remindersOff: remindersOffForced || reminders.permission === "off" ? remindersOffText : null,
    hasLinks: { privacy: links.privacy !== null, help: links.help !== null },
    townSheet: { open: sheet.kind === "town", towns: townChoices(towns, location.point, town?.slug ?? "") },
    filterSheet: {
      open: filterGroup != null,
      title: filterGroup?.title ?? "",
      groups: filterGroup ? [filterGroup] : [],
    },
    reminderSheet: {
      open: sheet.kind === "reminder",
      groups: [
        {
          key: "reminder",
          title: "Saved reminders",
          multi: false,
          options: reminderChoices.map((h) => ({
            value: String(h),
            label: reminderText(h),
            selected: state.reminderHours === h,
          })),
        },
      ],
    },
    signInSheet: signIn.view,
    moneySheetOpen: sheet.kind === "money",
  };

  const actions: ProfileActions = {
    ...signedIn.actions,
    openSignIn,
    typeSignIn: signIn.type,
    submitSignIn: signIn.submit,
    continueWith: signIn.continueWith,
    backToEmail: signIn.back,
    closeSignIn: signIn.close,
    openTowns: () => setSheet({ kind: "town" }),
    pickTown: (slug) => {
      update((s) => pickTown(s, slug));
      close();
    },
    setUseLocation: location.setUseLocation,
    openFilter: (key) => setSheet({ kind: "filter", key }),
    chooseFilter: (key, value) => update((s) => setFilters(s, chooseFilter(s.filters, key as FilterKey, value))),
    setFamilyFirst: (on) => update((s) => setFamilyFirst(s, on)),
    setWeeklyEmail: weekly.set,
    openReminders: () => setSheet({ kind: "reminder" }),
    chooseReminder: (value) => update((s) => setReminderHours(s, Number(value))),
    openSettings: reminders.openSettings,
    openMoney: () => setSheet({ kind: "money" }),
    openPrivacy: () => {
      if (links.privacy) void Linking.openURL(links.privacy);
    },
    openHelp: () => {
      if (links.help) void Linking.openURL(links.help);
    },
    closeSheet: close,
  };
  return { view, actions };
}
