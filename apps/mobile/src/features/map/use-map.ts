import {
  areaName,
  cameraForView,
  type DayChip,
  dayChips,
  defaultMapSize,
  exploreSections,
  type FilterSummary,
  filterSummary,
  inView,
  type LatLng,
  type Listing,
  type MapCamera,
  type MapFrame,
  type MapView,
  mapPxPerKm,
  maxMapZoom,
  minMapZoom,
  nearestTown,
  panView,
  pinText,
  viewFromCamera,
  zoomFor,
} from "@app/shared";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, AppState, Linking, Platform } from "react-native";
import { setScreenPreview, useScreenPreview } from "../../dev/screen-preview";
import { useListings } from "../../store/listings";
import { usePhoneState } from "../../store/phone-state";
import {
  countText,
  groupLabel,
  type MapCard,
  type MapCredit,
  type MapDirection,
  mapCard,
  mapWaitMs,
  middleOf,
  nextStreets,
  nextZoom,
  type SpotList,
  type StreetsEvent,
  type StreetsState,
  sameCamera,
  searchKm,
  spotList,
  stepText,
  type ZoomDirection,
} from "./map.logic";
import type { StreetMapProps } from "./street-map.types";

export type MapStatus = "loading" | "error" | "empty" | "ready";
// Where 'Search this area' is: nothing asked, an ask on its way, or the last ask failed (the map keeps its pins).
export type AreaSearch = "idle" | "searching" | "failed";

export type MapPin = {
  id: string;
  text: string;
  // What a screen reader says: '£14: Ghosts of Old Leeds lantern walk'.
  label: string;
  lat: number;
  lng: number;
  free: boolean;
  selected: boolean;
};

// The round pin for the spot whose list is open.
export type MapSpotPin = LatLng & { id: string; text: string; label: string };

export type MapScreenView = {
  status: MapStatus;
  // The streets can't load, so a message covers the map. Never with status "error", which has its own message.
  noMap: boolean;
  // Goes up with each new try at loading the streets.
  attempt: number;
  area: string;
  day: { chip: DayChip; label: string };
  pills: FilterSummary;
  count: string;
  // Without the sidequests of the open spot, which share spotPin.
  pins: MapPin[];
  // null while the list for a spot is open.
  card: MapCard | null;
  // The open list for several sidequests at one spot, and its pin. Both are null when it is closed.
  spot: SpotList | null;
  spotPin: MapSpotPin | null;
  // 'Search this area' shows once the map has moved since the last search.
  canSearch: boolean;
  search: AreaSearch;
  // Where the app wants the map. It moves there only when the number changes.
  target: StreetMapProps["target"];
  // How far out and in the map may go.
  zoom: { min: number; max: number };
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
  // The map came to rest, moved by a person or by the app.
  settle: (camera: MapCamera, byPerson: boolean) => void;
  // What the street map reports: its first map data, or that this browser cannot draw it.
  streetsArrived: () => void;
  cannotDraw: () => void;
  // For screen readers: move half a screen, or zoom by 1. Each says what happened.
  move: (direction: MapDirection) => void;
  zoom: (direction: ZoomDirection) => void;
  tapPin: (id: string) => void;
  closeSpot: () => void;
  openListing: (id: string) => void;
  searchThisArea: () => void;
  searchWider: () => void;
  openList: () => void;
  openFilters: () => void;
  openCredit: (credit: MapCredit) => void;
  retry: () => void;
};

// Where the map is: the place it last came to rest (or was last sent), the app's latest move, and how many times a
// person has moved it since it was last put on the town. At 0 the map still follows the town.
type Placed = { camera: MapCamera; target: StreetMapProps["target"]; personMoves: number };

// The app moves the map: a new number makes the street map go there.
const sendTo = (old: Placed, camera: MapCamera, animate: boolean): Pick<Placed, "camera" | "target"> => ({
  camera,
  target: { ...camera, id: old.target.id + 1, animate },
});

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
  const { width, height, top, bottom } = layout;
  const frame: MapFrame = { width, height, top, bottom };
  const townCamera = () => cameraForView(from, zoomFor(mapPxPerKm, from.lat), frame);
  const [placed, setPlaced] = useState<Placed>(() => {
    const camera = townCamera();
    return { camera, target: { ...camera, id: 1, animate: false }, personMoves: 0 };
  });
  // null: the whole town. Otherwise the view at the last 'Search this area', with the listings the server gave for it
  // (null with sample data, where the town's listings are narrowed to the view).
  const [searched, setSearched] = useState<{ view: MapView; listings: Listing[] | null } | null>(null);
  const [search, setSearch] = useState<AreaSearch>("idle");
  // Each ask gets a number, so an answer that comes after a newer ask, a new town or Search a wider area is ignored.
  const askNumber = useRef(0);
  // How many of the person's moves the last search took in. Any since then bring 'Search this area' back.
  const [searchedMoves, setSearchedMoves] = useState(0);
  const moved = placed.personMoves !== searchedMoves;
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // The ids of the spot whose list is open. The chosen pin is kept meanwhile, for when the list closes. A developer
  // preview can open the list.
  const previewSpot = (preview?.kind === "listings" && preview.openSpot) || null;
  const [openSpot, setOpenSpot] = useState<string[] | null>(previewSpot);
  const shownPreview = useRef(preview);
  // biome-ignore lint/correctness/useExhaustiveDependencies: only another preview opens or closes the list.
  useEffect(() => {
    if (shownPreview.current === preview) return;
    shownPreview.current = preview;
    setOpenSpot(previewSpot);
  }, [preview]);

  const [streets, setStreets] = useState<{ state: StreetsState; attempt: number }>({ state: "waiting", attempt: 1 });
  const tellStreets = useCallback((event: StreetsEvent) => {
    setStreets((old) => {
      const next = nextStreets(old.state, event);
      return next === old.state ? old : { ...old, state: next };
    });
  }, []);

  // The clock for the streets. It runs only while this tab is open and the app is in front, from zero each time.
  const waiting = streets.state === "waiting";
  useFocusEffect(
    useCallback(() => {
      if (!waiting) return;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const stop = () => clearTimeout(timer);
      const start = () => {
        stop();
        timer = setTimeout(() => tellStreets("timeUp"), mapWaitMs);
      };
      if (AppState.currentState !== "background" && AppState.currentState !== "inactive") start();
      const sub = AppState.addEventListener("change", (s) => (s === "active" ? start() : stop()));
      return () => {
        stop();
        sub.remove();
      };
    }, [waiting, tellStreets]),
  );

  // Back to the whole town, with nothing searched or chosen.
  const startOnTown = (animate: boolean) => {
    askNumber.current += 1;
    const camera = townCamera();
    setPlaced((old) => ({ ...sendTo(old, camera, animate), personMoves: 0 }));
    setSearched(null);
    setSearch("idle");
    setSearchedMoves(0);
    setSelectedId(null);
    setOpenSpot(null);
  };

  // A new town (or the kept town read from the phone) starts the map again on its centre.
  const shownTown = useRef(town?.slug);
  // biome-ignore lint/correctness/useExhaustiveDependencies: only a change of town resets the map.
  useEffect(() => {
    if (shownTown.current === town?.slug) return;
    shownTown.current = town?.slug;
    startOnTown(false);
  }, [town?.slug]);

  // The bars are measured after the map opens, and the card grows and shrinks. Until a person moves the map, the town
  // stays in the middle of what is left uncovered; after that the map stays where they put it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only a change of size aims the map again.
  useEffect(() => {
    const camera = townCamera();
    setPlaced((old) =>
      old.personMoves > 0 || sameCamera(old.camera, camera) ? old : { ...old, ...sendTo(old, camera, false) },
    );
  }, [width, height, top, bottom]);

  // The view is the part of the map left uncovered, so 'what is in view' is what a person can see.
  const view: MapView = viewFromCamera(placed.camera, frame);
  const areaListings = searched?.listings ?? null;
  const areaResults = useMemo(
    () => (areaListings ? exploreSections(areaListings, filters, from, now).results : null),
    [areaListings, filters, from, now],
  );
  const shown = searched ? inView(areaResults ?? results, searched.view) : results;
  const selected = shown.find((l) => l.id === selectedId) ?? shown[0] ?? null;

  const status: MapStatus =
    preview?.kind === "loading" || !ready || (!preview && listingsStatus === "loading")
      ? "loading"
      : preview?.kind === "error" || (!preview && listingsStatus === "error")
        ? "error"
        : shown.length === 0
          ? "empty"
          : "ready";

  const streetsFailed = streets.state === "failed";
  const noMap = status !== "error" && (preview ? preview.kind === "listings" && preview.noMap === true : streetsFailed);

  // iPhones do not read the message by themselves, as Android phones and browsers do.
  // biome-ignore lint/correctness/useExhaustiveDependencies: said once, when the streets fail, if the message shows.
  useEffect(() => {
    if (streetsFailed && noMap && Platform.OS === "ios")
      AccessibilityInfo.announceForAccessibility("The map can’t load");
  }, [streetsFailed]);

  const spot = status === "ready" && !noMap && openSpot ? spotList(shown, openSpot, now) : null;
  const spotIds = new Set(spot?.rows.map((row) => row.id));
  const inSpot = shown.filter((l) => spotIds.has(l.id));
  const chosen = spot ? null : selected;

  // A list that can no longer show stays closed, instead of coming back by itself later.
  const spotGone = openSpot !== null && spot === null && status !== "loading";
  useEffect(() => {
    if (spotGone) setOpenSpot(null);
  }, [spotGone]);

  // iPhones do not read the list's title by themselves either.
  const spotTitle = spot?.title;
  // biome-ignore lint/correctness/useExhaustiveDependencies: said once, when the list opens.
  useEffect(() => {
    if (spotTitle && Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(spotTitle);
  }, [spotTitle === undefined]);

  const pins: MapPin[] =
    status === "ready" && !noMap
      ? shown.flatMap((l) => {
          if (spotIds.has(l.id)) return [];
          const text = pinText(l);
          return {
            id: l.id,
            text,
            label: `${text}: ${l.title}`,
            lat: l.lat,
            lng: l.lng,
            free: l.priceGBP === 0,
            selected: l.id === chosen?.id,
          };
        })
      : [];

  const today = dayChips(now).find((c) => c.chip === filters.day);
  const areaOf = (shownView: MapView) => (town ? areaName(shownView, town, areaListings ?? townListings) : "");
  const zoomLimits = { min: minMapZoom(view), max: maxMapZoom };
  const screenView: MapScreenView = {
    status,
    noMap,
    attempt: streets.attempt,
    area: areaOf(searched?.view ?? view),
    day: { chip: filters.day, label: today?.label ?? filters.day },
    pills: filterSummary(filters),
    count: countText(shown.length),
    pins,
    card: status === "ready" && chosen ? mapCard(chosen, from, now) : null,
    spot,
    spotPin: spot
      ? {
          // Its own id, so it never takes over the marker of a price pin, which stands on its place another way.
          id: `spot:${spot.rows.map((row) => row.id).join()}`,
          ...middleOf(inSpot),
          text: String(inSpot.length),
          label: groupLabel(inSpot.length),
        }
      : null,
    canSearch: !noMap && (moved || search === "searching") && status !== "loading" && status !== "error",
    search,
    target: placed.target,
    zoom: zoomLimits,
    covered: { top, bottom },
    creditHeight: layout.credit,
    preview: preview?.name ?? null,
  };

  // A person's step with a screen reader: go there, and say the step and the area the map now shows.
  const stepTo = (step: MapDirection | ZoomDirection, center: LatLng, zoom: number) => {
    const camera = cameraForView(center, zoom, frame);
    setPlaced((old) => ({ ...sendTo(old, camera, false), personMoves: old.personMoves + 1 }));
    AccessibilityInfo.announceForAccessibility(stepText(step, true, areaOf(viewFromCamera(camera, frame))));
  };

  const openListing = (id: string) => router.push({ pathname: "/listing/[id]", params: { id } });
  const actions: MapActions = {
    layout: (part) =>
      setLayout((old) => {
        const next = { ...old, ...part };
        const same = (Object.keys(next) as (keyof MapLayout)[]).every((k) => next[k] === old[k]);
        return same ? old : next;
      }),
    settle: (camera, byPerson) =>
      setPlaced((old) =>
        sameCamera(old.camera, camera) ? old : { ...old, camera, personMoves: old.personMoves + (byPerson ? 1 : 0) },
      ),
    streetsArrived: () => tellStreets("arrived"),
    cannotDraw: () => tellStreets("cannotDraw"),
    move: (direction) => {
      const half = { x: view.width / 2, y: view.height / 2 };
      const by = { north: [0, half.y], south: [0, -half.y], east: [-half.x, 0], west: [half.x, 0] }[direction];
      const { center } = panView(view, by[0] ?? 0, by[1] ?? 0);
      stepTo(direction, center, placed.camera.zoom);
    },
    zoom: (direction) => {
      const next = nextZoom(direction, placed.camera.zoom, zoomLimits);
      if (next !== null) stepTo(direction, view.center, next);
      else AccessibilityInfo.announceForAccessibility(stepText(direction, false, areaOf(view)));
    },
    // The first tap on a pin shows its card; a tap on the pin already shown opens it.
    // While the list is open no pin is chosen, so any tap on one shows its card.
    tapPin: (id) => {
      if (id === chosen?.id) return openListing(id);
      setSelectedId(id);
      setOpenSpot(null);
    },
    closeSpot: () => setOpenSpot(null),
    openListing,
    // With sample data the view narrows the town's listings. With the server it asks for what is on screen, even
    // outside the chosen town, and shows that with the same filters. A failed ask keeps the pins and says so.
    searchThisArea: () => {
      if (search === "searching") return;
      if (!searchArea) {
        setSearched({ view, listings: null });
        setSearchedMoves(placed.personMoves);
        setSelectedId(null);
        setOpenSpot(null);
        return;
      }
      const asked = view;
      const askedMoves = placed.personMoves;
      const ask = ++askNumber.current;
      setSearch("searching");
      searchArea(asked.center, searchKm(asked)).then(
        (listings) => {
          if (ask !== askNumber.current) return;
          setSearched({ view: asked, listings });
          setSearch("idle");
          setSearchedMoves(askedMoves);
          setSelectedId(null);
          setOpenSpot(null);
        },
        (error: unknown) => {
          // Expected when the network is slow or gone, so a warning, not an error report.
          console.warn("Could not search this area.", error);
          if (ask === askNumber.current) setSearch("failed");
        },
      );
    },
    searchWider: () => startOnTown(true),
    openList: () => router.navigate("/"),
    openFilters: () => router.push("/quiz"),
    openCredit: (credit) => {
      Linking.openURL(credit.url).catch((error: unknown) => {
        console.warn("Could not open the map credit.", error);
      });
    },
    // Trying again leaves a developer preview and asks again only for what failed. A new street map opens at the last
    // target, so that is first set to where the person is looking.
    retry: () => {
      setScreenPreview(null);
      if (listingsStatus === "error") refresh();
      if (streetsFailed) {
        setStreets((old) => ({ state: nextStreets(old.state, "tryAgain"), attempt: old.attempt + 1 }));
        setPlaced((old) => ({ ...old, ...sendTo(old, old.camera, false) }));
      }
    },
  };
  return { view: screenView, actions };
}
