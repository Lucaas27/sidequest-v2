import {
  chooseFilter,
  clearFilters,
  type DayChip,
  dailyFreePicks,
  dayChips,
  exploreSections,
  type FilterGroup,
  type FilterKey,
  type FilterSummary,
  type Filters,
  filterChoices,
  filterSummary,
  freePicksLeft,
  hasFiltersOn,
  type Listing,
  measureFrom,
  nearestTown,
  openedTodayCount,
  pickTown,
  setFilters,
  type TownChoice,
  toggleSaved,
  townChoices,
} from "@app/shared";
import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { setScreenPreview, useScreenPreview } from "../../dev/screen-preview";
import { useAccount } from "../../store/account";
import { useListings } from "../../store/listings";
import { useMyLocation } from "../../store/location";
import { usePhoneState } from "../../store/phone-state";
import {
  cardFor,
  type ExploreCard,
  emptyText,
  exploreHeading,
  freePicksText,
  resultsTitle,
  showCountText,
  todayLine,
  type UndatedRow,
  undatedRow,
} from "./explore.logic";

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
  // True while any filter is on, so the Clear all chip shows.
  filtersOn: boolean;
  // null when signed in, as every pick is open then.
  freePicks: { lead: string; rest: string } | null;
  newThisWeek: ExploreCard[];
  hasMoreNew: boolean;
  resultsTitle: string;
  results: ExploreCard[];
  datesNotConfirmed: UndatedRow[];
  empty: { title: string; body: string; offerWeekend: boolean };
  // The developer preview being shown, or null for real data.
  preview: string | null;
  townSheet: { open: boolean; towns: TownChoice[]; useLocation: boolean; note: string };
  filterSheet: {
    open: boolean;
    title: string;
    groups: FilterGroup[];
    doneLabel: string;
    // True for 'All filters', false for one pill's sheet.
    all: boolean;
    canClear: boolean;
  };
};

// Which sheet is open over Explore: none, the towns, or the filters (one pill's group, or all of them).
type OpenSheet = { kind: "none" } | { kind: "town" } | { kind: "filters"; only: FilterKey | null };

export type ExploreActions = {
  pickDay: (chip: DayChip) => void;
  toggleSave: (id: string) => void;
  openListing: (id: string) => void;
  openQuiz: () => void;
  joinFree: () => void;
  openMap: () => void;
  openSaved: () => void;
  seeAllNew: () => void;
  showWeekend: () => void;
  clearFilters: () => void;
  retry: () => void;
  openTowns: () => void;
  pickTown: (slug: string) => void;
  setUseLocation: (on: boolean) => void;
  // Opens the filter sheet on one pill's choices, or on all of them with null ('All filters').
  openFilters: (only: FilterKey | null) => void;
  chooseFilter: (key: FilterKey, value: string) => void;
  closeSheet: () => void;
};

export function useExplore(): { view: ExploreView; actions: ExploreActions } {
  const { state, ready, update } = usePhoneState();
  const { listings: allListings, towns, town, now, status: listingsStatus, refresh } = useListings();
  const signedIn = useAccount().status === "signed-in";
  const preview = useScreenPreview();
  const router = useRouter();
  const location = useMyLocation();
  const [allNew, setAllNew] = useState(false);
  const [sheet, setSheet] = useState<OpenSheet>({ kind: "none" });
  const { filters, savedIds } = state;

  const listings: Listing[] = useMemo(() => {
    if (preview?.kind === "listings") return preview.listings;
    // Listings have no town: each belongs to the town whose centre is nearest.
    return allListings.filter((l) => nearestTown(l, towns)?.slug === town?.slug);
  }, [preview, town, allListings, towns]);
  const from = useMemo(
    () => (town ? measureFrom(town, location.point, towns) : { lat: 0, lng: 0 }),
    [town, location.point, towns],
  );
  const sections = useMemo(() => exploreSections(listings, filters, from, now), [listings, filters, from, now]);

  const status: ExploreStatus =
    preview?.kind === "loading" || !ready || (!preview && listingsStatus === "loading")
      ? "loading"
      : preview?.kind === "error" || (!preview && listingsStatus === "error")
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
    filtersOn: hasFiltersOn(filters),
    freePicks: signedIn ? null : freePicksText(freePicksLeft(openedTodayCount(state, now), now), dailyFreePicks(now)),
    newThisWeek: (allNew ? sections.newThisWeek : sections.newThisWeek.slice(0, newRowLength)).map(card),
    hasMoreNew: !allNew && sections.newThisWeek.length > newRowLength,
    resultsTitle: resultsTitle(filters.day),
    results: sections.results.map(card),
    datesNotConfirmed: sections.datesNotConfirmed.map((l) => undatedRow(l, from)),
    empty: emptyText(filters, town?.name ?? ""),
    preview: preview?.name ?? null,
    townSheet: {
      open: sheet.kind === "town",
      towns: townChoices(towns, location.point, town?.slug ?? ""),
      useLocation: state.useLocation,
      note: location.note,
    },
    filterSheet: filterSheetView(sheet, filters, sections.count),
  };

  const pickDay = (day: DayChip) => update((s) => setFilters(s, { ...s.filters, day }));
  const actions: ExploreActions = {
    pickDay,
    toggleSave: (id) => update((s) => toggleSaved(s, id)),
    openListing: (id) => router.push({ pathname: "/listing/[id]", params: { id } }),
    openQuiz: () => router.push("/quiz"),
    joinFree: () => router.navigate({ pathname: "/profile", params: { link: "join" } }),
    openMap: () => router.navigate("/map"),
    openSaved: () => router.navigate("/saved"),
    seeAllNew: () => setAllNew(true),
    showWeekend: () => pickDay("weekend"),
    clearFilters: () => update((s) => setFilters(s, clearFilters(s.filters))),
    // Trying again leaves a developer preview and asks the server again.
    retry: () => {
      setScreenPreview(null);
      refresh();
    },
    openTowns: () => setSheet({ kind: "town" }),
    pickTown: (slug) => {
      update((s) => pickTown(s, slug));
      setSheet({ kind: "none" });
    },
    setUseLocation: location.setUseLocation,
    openFilters: (only) => setSheet({ kind: "filters", only }),
    chooseFilter: (key, value) => update((s) => setFilters(s, chooseFilter(s.filters, key, value))),
    closeSheet: () => setSheet({ kind: "none" }),
  };
  return { view, actions };
}

function filterSheetView(sheet: OpenSheet, filters: Filters, count: number): ExploreView["filterSheet"] {
  const all = filterChoices(filters);
  const only = sheet.kind === "filters" ? sheet.only : null;
  const groups = only ? all.filter((g) => g.key === only) : all;
  return {
    open: sheet.kind === "filters",
    title: only ? (groups[0]?.title ?? "") : "All filters",
    all: only === null,
    groups,
    doneLabel: showCountText(count),
    canClear: hasFiltersOn(filters),
  };
}
