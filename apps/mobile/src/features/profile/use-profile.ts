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
  setWeeklyEmail,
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
  aboutLinks,
  codeDigits,
  emptySignIn,
  type LinkParams,
  linkedForm,
  moodsText,
  reminderText,
  type SignInForm,
  type SignInPreview,
  type SignInSheetView,
  signInCheck,
  signInPreviews,
  signInSheet,
  weeklyEmailText,
} from "./profile.logic";

// The filter groups Profile changes (time and the day stay on Explore), plus the reminder hours.
type ProfileFilterKey = Extract<FilterKey, "budget" | "distance" | "mood">;
type OpenSheet =
  | { kind: "none" }
  | { kind: "town" }
  | { kind: "filter"; key: ProfileFilterKey }
  | { kind: "reminder" }
  | { kind: "sign-in" }
  | { kind: "money" };

// The reminder hours, shown in the same sheet as the filters.
type ChoiceGroup = { key: string; title: string; multi: boolean; options: FilterOption[] };

export type ProfileView = {
  town: string;
  useLocation: boolean;
  locationNote: string;
  budget: string;
  distance: string;
  moods: string;
  familyFirst: boolean;
  weeklyEmail: boolean;
  weeklyEmailNote: string;
  reminder: string;
  // The note under Saved reminders when the phone refuses notifications, else null.
  remindersOff: string | null;
  hasLinks: { privacy: boolean; help: boolean };
  townSheet: { open: boolean; towns: TownChoice[] };
  filterSheet: { open: boolean; title: string; groups: FilterGroup[] };
  reminderSheet: { open: boolean; groups: ChoiceGroup[] };
  signInSheet: SignInSheetView & { open: boolean };
  moneySheetOpen: boolean;
};

export type ProfileActions = {
  openSignIn: () => void;
  typeSignIn: (text: string) => void;
  submitSignIn: () => void;
  continueWith: (provider: Provider) => void;
  backToEmail: () => void;
  closeSignIn: () => void;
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

// remindersOffForced: the developer screen shows the refused-notifications note (?reminders=off).
export function useProfile(
  remindersOffForced = false,
  preview: SignInPreview | null = null,
  linked: LinkParams = {},
): { view: ProfileView; actions: ProfileActions } {
  const { state, update } = usePhoneState();
  const reminders = useReminders();
  const { towns, town } = useListings();
  const location = useMyLocation();
  const [sheet, setSheet] = useState<OpenSheet>({ kind: "none" });
  const close = () => setSheet({ kind: "none" });
  const openSignIn = () => setSheet({ kind: "sign-in" });
  const signIn = useSignIn(preview, linked, sheet.kind === "sign-in", openSignIn, close);
  const summary = filterSummary(state.filters);
  const links = aboutLinks(process.env.EXPO_PUBLIC_API_URL);
  const filterGroup = sheet.kind === "filter" ? filterChoices(state.filters).find((g) => g.key === sheet.key) : null;

  const view: ProfileView = {
    town: town?.name ?? "",
    useLocation: state.useLocation,
    locationNote: location.note,
    budget: summary.budget.text,
    distance: summary.distance.text,
    moods: moodsText(state.filters),
    familyFirst: state.filters.familyFirst,
    weeklyEmail: state.weeklyEmail,
    weeklyEmailNote: weeklyEmailText(),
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
    setWeeklyEmail: (on) => update((s) => setWeeklyEmail(s, on)),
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
