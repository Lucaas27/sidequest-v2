import {
  areaName,
  type DayChip,
  dayChips,
  defaultMapSize,
  exploreSections,
  type FilterSummary,
  filterSummary,
  inView,
  type LatLng,
  type Listing,
  type MapView,
  mapPxPerKm,
  nearestTown,
  panView,
  pinText,
  project,
  spreadPins,
} from "@app/shared";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Linking } from "react-native";
import { setScreenPreview, useScreenPreview } from "../../dev/screen-preview";
import { useListings } from "../../store/listings";
import { usePhoneState } from "../../store/phone-state";
import { countText, type MapCard, type MapCredit, mapCard, searchKm } from "./map.logic";

export type MapStatus = "loading" | "error" | "empty" | "ready";
// Where 'Search this area' is: nothing asked, an ask on its way, or the last ask failed (the map keeps its pins).
export type AreaSearch = "idle" | "searching" | "failed";
export type MapDirection = "north" | "south" | "east" | "west";

export type MapPin = {
  id: string;
  text: string;
  // What a screen reader says: '£14: Ghosts of Old Leeds lantern walk'.
  label: string;
  x: number;
  y: number;
  free: boolean;
  selected: boolean;
};

export type MapScreenView = {
  status: MapStatus;
  area: string;
  day: { chip: DayChip; label: string };
  pills: FilterSummary;
  count: string;
  // Chosen pin first drawn last, so it sits on top.
  pins: MapPin[];
  card: MapCard | null;
  // 'Search this area' shows once the map has moved since the last search.
  canSearch: boolean;
  search: AreaSearch;
  // The whole map area on screen, which the drawn base covers.
  size: { width: number; height: number };
  // Where the town's centre is on screen, so the drawn base moves with the pins.
  anchor: { x: number; y: number };
  // How much of the map the top bar and the bottom card cover.
  covered: { top: number; bottom: number };
  // How tall the map credit is, which grows when its words wrap, so the buttons can sit above it.
  creditHeight: number;
  preview: string | null;
};

// Where things sit on screen: the map area, how much of its top and bottom the bars cover, and the credit's height.
export type MapLayout = { width: number; height: number; top: number; bottom: number; credit: number };

export type MapActions = {
  layout: (part: Partial<MapLayout>) => void;
  // While a finger drags: how far it has moved since it went down.
  drag: (dx: number, dy: number) => void;
  dragEnd: (dx: number, dy: number) => void;
  // For screen readers: move half a screen.
  move: (direction: MapDirection) => void;
  tapPin: (id: string) => void;
  openListing: (id: string) => void;
  searchThisArea: () => void;
  searchWider: () => void;
  openList: () => void;
  openFilters: () => void;
  openCredit: (credit: MapCredit) => void;
  retry: () => void;
};

export function useMap(): { view: MapScreenView; actions: MapActions } {
  const { state, ready } = usePhoneState();
  const { listings: allListings, towns, town, now, status: listingsStatus, refresh, searchArea } = useListings();
  const preview = useScreenPreview();
  const router = useRouter();
  const { filters } = state;

  // The same town, listings, filters and measuring point as Explore.
  const from: LatLng = town ?? { lat: 0, lng: 0 };
  const townListings: Listing[] = useMemo(() => {
    if (preview?.kind === "listings") return preview.listings;
    return allListings.filter((l) => nearestTown(l, towns)?.slug === town?.slug);
  }, [preview, town, allListings, towns]);
  const results = useMemo(
    () => exploreSections(townListings, filters, from, now).results,
    [townListings, filters, from, now],
  );

  const [layout, setLayout] = useState<MapLayout>({ ...defaultMapSize, top: 0, bottom: 0, credit: 0 });
  // The view is the part of the map left uncovered, so 'what is in view' is what a person can see.
  const size = { width: layout.width, height: Math.max(1, layout.height - layout.top - layout.bottom) };
  const [center, setCenter] = useState<LatLng>({ lat: from.lat, lng: from.lng });
  const [dragBy, setDragBy] = useState({ dx: 0, dy: 0 });
  // null: the whole town. Otherwise the view at the last 'Search this area', with the listings the server gave for it
  // (null with sample data, where the town's listings are narrowed to the view).
  const [searched, setSearched] = useState<{ view: MapView; listings: Listing[] | null } | null>(null);
  const [search, setSearch] = useState<AreaSearch>("idle");
  // Each ask gets a number, so an answer that comes after a newer ask, a new town or Search a wider area is ignored.
  const askNumber = useRef(0);
  const [moved, setMoved] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // A new town (or the kept town read from the phone) starts the map again on its centre.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only a change of town resets the map.
  useEffect(() => {
    askNumber.current += 1;
    setCenter({ lat: from.lat, lng: from.lng });
    setSearched(null);
    setSearch("idle");
    setMoved(false);
    setSelectedId(null);
  }, [town?.slug]);

  const view: MapView = { center, ...size, pxPerKm: mapPxPerKm };
  const areaListings = searched?.listings ?? null;
  const areaResults = useMemo(
    () => (areaListings ? exploreSections(areaListings, filters, from, now).results : null),
    [areaListings, filters, from, now],
  );
  const shown = searched ? inView(areaResults ?? results, searched.view) : results;
  const selected = shown.find((l) => l.id === selectedId) ?? shown[0] ?? null;
  // During a drag everything on the map follows the finger.
  const live = dragBy.dx || dragBy.dy ? panView(view, dragBy.dx, dragBy.dy) : view;

  const status: MapStatus =
    preview?.kind === "loading" || !ready || (!preview && listingsStatus === "loading")
      ? "loading"
      : preview?.kind === "error" || (!preview && listingsStatus === "error")
        ? "error"
        : shown.length === 0
          ? "empty"
          : "ready";

  // The chosen pin goes first so it stays on its spot, then is drawn last so it sits on top.
  const onScreen = (p: { x: number; y: number }) => ({ x: p.x, y: p.y + layout.top });
  const pins: MapPin[] =
    status === "ready"
      ? spreadPins(
          [...shown]
            .sort((a, b) => Number(b.id === selected?.id) - Number(a.id === selected?.id))
            .map((l) => {
              const text = pinText(l);
              return {
                id: l.id,
                text,
                label: `${text}: ${l.title}`,
                ...onScreen(project(l.lat, l.lng, live)),
                free: l.priceGBP === 0,
                selected: l.id === selected?.id,
              };
            }),
        ).reverse()
      : [];

  const today = dayChips(now).find((c) => c.chip === filters.day);
  const screenView: MapScreenView = {
    status,
    area: town ? areaName(searched?.view ?? view, town, areaListings ?? townListings) : "",
    day: { chip: filters.day, label: today?.label ?? filters.day },
    pills: filterSummary(filters),
    count: countText(shown.length),
    pins,
    card: status === "ready" && selected ? mapCard(selected, from, now) : null,
    canSearch: (moved || search === "searching") && status !== "loading" && status !== "error",
    search,
    size: { width: layout.width, height: layout.height },
    anchor: onScreen(project(from.lat, from.lng, live)),
    covered: { top: layout.top, bottom: layout.bottom },
    creditHeight: layout.credit,
    preview: preview?.name ?? null,
  };

  const moveBy = (dx: number, dy: number) => {
    setCenter(panView(view, dx, dy).center);
    setMoved(true);
  };
  const openListing = (id: string) => router.push({ pathname: "/listing/[id]", params: { id } });
  const actions: MapActions = {
    layout: (part) =>
      setLayout((old) => {
        const next = { ...old, ...part };
        const same = (Object.keys(next) as (keyof MapLayout)[]).every((k) => next[k] === old[k]);
        return same ? old : next;
      }),
    drag: (dx, dy) => setDragBy({ dx, dy }),
    dragEnd: (dx, dy) => {
      setDragBy({ dx: 0, dy: 0 });
      moveBy(dx, dy);
    },
    move: (direction) => {
      const half = { x: size.width / 2, y: size.height / 2 };
      const by = { north: [0, half.y], south: [0, -half.y], east: [-half.x, 0], west: [half.x, 0] }[direction];
      moveBy(by[0] ?? 0, by[1] ?? 0);
    },
    // The first tap on a pin shows its card; a tap on the pin already shown opens it.
    tapPin: (id) => (id === selected?.id ? openListing(id) : setSelectedId(id)),
    openListing,
    // With sample data the view narrows the town's listings. With the server it asks for what is on screen, even
    // outside the chosen town, and shows that with the same filters. A failed ask keeps the pins and says so.
    searchThisArea: () => {
      if (search === "searching") return;
      if (!searchArea) {
        setSearched({ view, listings: null });
        setMoved(false);
        setSelectedId(null);
        return;
      }
      const asked = view;
      const ask = ++askNumber.current;
      setSearch("searching");
      searchArea(asked.center, searchKm(asked)).then(
        (listings) => {
          if (ask !== askNumber.current) return;
          setSearched({ view: asked, listings });
          setSearch("idle");
          setMoved(false);
          setSelectedId(null);
        },
        (error: unknown) => {
          // Expected when the network is slow or gone, so a warning, not an error report.
          console.warn("Could not search this area.", error);
          if (ask === askNumber.current) setSearch("failed");
        },
      );
    },
    searchWider: () => {
      askNumber.current += 1;
      setSearch("idle");
      setCenter({ lat: from.lat, lng: from.lng });
      setSearched(null);
      setMoved(false);
      setSelectedId(null);
    },
    openList: () => router.navigate("/"),
    openFilters: () => router.push("/quiz"),
    openCredit: (credit) => {
      Linking.openURL(credit.url).catch((error: unknown) => {
        console.warn("Could not open the map credit.", error);
      });
    },
    // Trying again leaves a developer preview and asks the server again.
    retry: () => {
      setScreenPreview(null);
      refresh();
    },
  };
  return { view: screenView, actions };
}
