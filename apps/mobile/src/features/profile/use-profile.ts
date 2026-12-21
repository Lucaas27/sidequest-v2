import {
  chooseFilter,
  type FilterGroup,
  type FilterKey,
  type FilterOption,
  filterChoices,
  filterSummary,
  reminderChoices,
  sampleTowns,
  setFamilyFirst,
  setFilters,
  setReminderHours,
  setWeeklyEmail,
  type TownChoice,
  townChoices,
} from "@app/shared";
import Constants from "expo-constants";
import { useState } from "react";
import { Linking } from "react-native";
import { useMyLocation } from "../../store/location";
import { usePhoneState } from "../../store/phone-state";
import { aboutLinks, moodsText, reminderText, sourcesText, weeklyEmailText } from "./profile.logic";

const towns = sampleTowns();

// The filter groups Profile changes (time and the day stay on Explore), plus the reminder hours.
type ProfileFilterKey = Extract<FilterKey, "budget" | "distance" | "mood">;
type OpenSheet =
  | { kind: "none" }
  | { kind: "town" }
  | { kind: "filter"; key: ProfileFilterKey }
  | { kind: "reminder" }
  | { kind: "accounts" }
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
  sources: string;
  hasLinks: { privacy: boolean; help: boolean };
  townSheet: { open: boolean; towns: TownChoice[] };
  filterSheet: { open: boolean; title: string; groups: FilterGroup[] };
  reminderSheet: { open: boolean; groups: ChoiceGroup[] };
  accountsSheetOpen: boolean;
  moneySheetOpen: boolean;
};

export type ProfileActions = {
  openSignIn: () => void;
  openTowns: () => void;
  pickTown: (slug: string) => void;
  setUseLocation: (on: boolean) => void;
  openFilter: (key: ProfileFilterKey) => void;
  chooseFilter: (key: string, value: string) => void;
  setFamilyFirst: (on: boolean) => void;
  setWeeklyEmail: (on: boolean) => void;
  openReminders: () => void;
  chooseReminder: (value: string) => void;
  openMoney: () => void;
  openPrivacy: () => void;
  openHelp: () => void;
  closeSheet: () => void;
};

export function useProfile(): { view: ProfileView; actions: ProfileActions } {
  const { state, update } = usePhoneState();
  const location = useMyLocation();
  const [sheet, setSheet] = useState<OpenSheet>({ kind: "none" });
  const town = towns.find((t) => t.slug === state.townSlug) ?? towns.find((t) => t.slug === "leeds") ?? towns[0];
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
    sources: sourcesText(Constants.expoConfig?.version ?? "unknown"),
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
    accountsSheetOpen: sheet.kind === "accounts",
    moneySheetOpen: sheet.kind === "money",
  };

  const close = () => setSheet({ kind: "none" });
  const actions: ProfileActions = {
    openSignIn: () => setSheet({ kind: "accounts" }),
    openTowns: () => setSheet({ kind: "town" }),
    pickTown: (slug) => {
      update((s) => ({ ...s, townSlug: slug }));
      close();
    },
    setUseLocation: location.setUseLocation,
    openFilter: (key) => setSheet({ kind: "filter", key }),
    chooseFilter: (key, value) => update((s) => setFilters(s, chooseFilter(s.filters, key as FilterKey, value))),
    setFamilyFirst: (on) => update((s) => setFamilyFirst(s, on)),
    setWeeklyEmail: (on) => update((s) => setWeeklyEmail(s, on)),
    openReminders: () => setSheet({ kind: "reminder" }),
    chooseReminder: (value) => update((s) => setReminderHours(s, Number(value))),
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
