import {
  type DayChip,
  dailyFreePicks,
  dayChips,
  defaultFilters,
  exploreSections,
  type FilterSummary,
  filterSummary,
  freePicksLeft,
  type Listing,
  nearestTown,
  openedTodayCount,
  sampleListings,
  sampleNow,
  sampleTowns,
  setFilters,
  toggleSaved,
} from "@app/shared";
import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { setScreenPreview, useScreenPreview } from "../../dev/screen-preview";
import { usePhoneState } from "../../store/phone-state";
import {
  cardFor,
  type ExploreCard,
  emptyText,
  exploreHeading,
  freePicksText,
  resultsTitle,
  todayLine,
  type UndatedRow,
  undatedRow,
} from "./explore.logic";

// Goal 1 runs on sample data: a fixed Friday evening, no calls to the internet.
const now = sampleNow;
const towns = sampleTowns();
const allListings = sampleListings();
// How many New this week cards the row shows before 'See all'.
const newRowLength = 4;

export type ExploreStatus = "loading" | "error" | "empty" | "ready";

export type ExploreView = {
  status: ExploreStatus;
  town: string;
  heading: string;
  dateLine: string;
  chips: { chip: DayChip; label: string; selected: boolean }[];
  pills: FilterSummary;
  freePicks: { lead: string; rest: string };
  newThisWeek: ExploreCard[];
  hasMoreNew: boolean;
  resultsTitle: string;
  results: ExploreCard[];
  datesNotConfirmed: UndatedRow[];
  empty: { title: string; body: string; offerWeekend: boolean };
  // The developer preview being shown, or null for real data.
  preview: string | null;
};

export type ExploreActions = {
  pickDay: (chip: DayChip) => void;
  toggleSave: (id: string) => void;
  openListing: (id: string) => void;
  openQuiz: () => void;
  openProfile: () => void;
  openMap: () => void;
  openSaved: () => void;
  seeAllNew: () => void;
  showWeekend: () => void;
  clearFilters: () => void;
  retry: () => void;
};

export function useExplore(): { view: ExploreView; actions: ExploreActions } {
  const { state, ready, update } = usePhoneState();
  const preview = useScreenPreview();
  const router = useRouter();
  const [allNew, setAllNew] = useState(false);
  const { filters, savedIds } = state;

  const town = towns.find((t) => t.slug === state.townSlug) ?? towns.find((t) => t.slug === "leeds") ?? towns[0];
  const listings: Listing[] = useMemo(() => {
    if (preview?.kind === "listings") return preview.listings;
    // Listings have no town: each belongs to the town whose centre is nearest.
    return allListings.filter((l) => nearestTown(l, towns)?.slug === town?.slug);
  }, [preview, town]);
  const from = town ?? { lat: 0, lng: 0 };
  const sections = useMemo(() => exploreSections(listings, filters, from, now), [listings, filters, from]);

  const status: ExploreStatus =
    preview?.kind === "loading" || !ready
      ? "loading"
      : preview?.kind === "error"
        ? "error"
        : sections.results.length === 0
          ? "empty"
          : "ready";

  const card = (l: Listing) => cardFor(l, from, now, savedIds);
  const view: ExploreView = {
    status,
    town: town?.name ?? "",
    heading: exploreHeading(filters.day),
    dateLine: todayLine(now, sections.count),
    chips: dayChips(now).map((c) => ({ ...c, selected: c.chip === filters.day })),
    pills: filterSummary(filters),
    freePicks: freePicksText(freePicksLeft(openedTodayCount(state, now), now), dailyFreePicks(now)),
    newThisWeek: (allNew ? sections.newThisWeek : sections.newThisWeek.slice(0, newRowLength)).map(card),
    hasMoreNew: !allNew && sections.newThisWeek.length > newRowLength,
    resultsTitle: resultsTitle(filters.day),
    results: sections.results.map(card),
    datesNotConfirmed: sections.datesNotConfirmed.map((l) => undatedRow(l, from)),
    empty: emptyText(filters, town?.name ?? ""),
    preview: preview?.name ?? null,
  };

  const pickDay = (day: DayChip) => update((s) => setFilters(s, { ...s.filters, day }));
  const actions: ExploreActions = {
    pickDay,
    toggleSave: (id) => update((s) => toggleSaved(s, id)),
    openListing: (id) => router.push({ pathname: "/listing/[id]", params: { id } }),
    openQuiz: () => router.push("/quiz"),
    openProfile: () => router.navigate("/profile"),
    openMap: () => router.navigate("/map"),
    openSaved: () => router.navigate("/saved"),
    seeAllNew: () => setAllNew(true),
    showWeekend: () => pickDay("weekend"),
    clearFilters: () => update((s) => setFilters(s, { ...defaultFilters, day: s.filters.day })),
    // Sample data cannot fail to load, so only a developer preview shows the error; trying again leaves it.
    retry: () => setScreenPreview(null),
  };
  return { view, actions };
}
