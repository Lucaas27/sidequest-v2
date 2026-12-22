import {
  type LatLng,
  Listing,
  ListingsReply,
  measureFrom,
  sampleListings,
  sampleNow,
  sampleTowns,
  shownTownSlug,
  type Town,
  toUkDateTime,
  ukDate,
  ukTowns,
} from "@app/shared";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  keptListingsKey,
  listingsStatus,
  listingsUrl,
  rememberListings,
  savedCopies,
  savedListingsKey,
} from "./listings.logic";
import { useMyLocation } from "./location";
import { usePhoneState } from "./phone-state";

export type ListingsStatus = "loading" | "ready" | "error";

// What an ask around a point found, and how each source answered.
export type AreaAnswer = Pick<ListingsReply, "listings" | "sources">;

export type Listings = {
  listings: Listing[];
  towns: Town[];
  // The town every screen shows: the picked one; with real listings and none picked, the phone's nearest or London.
  town: Town | null;
  // The moment screens treat as now, as an ISO date with its UK offset.
  now: string;
  status: ListingsStatus;
  // Asks for the listings again.
  refresh: () => void;
  byId: (id: string) => Listing | null;
  // Asks the server for listings within km of a point, for the map's 'Search this area'. Its listings then open by id;
  // the town's own list is left alone. It rejects when the ask fails. null with sample data, which has nothing to ask.
  searchArea: ((point: LatLng, km: number) => Promise<Listing[]>) | null;
  // The same ask, also saying how each source answered, so Details can tell a listing that has gone from one whose
  // source failed.
  askArea: ((point: LatLng, km: number) => Promise<AreaAnswer>) | null;
  // A copy of each saved listing still on hand, even one the latest reply no longer holds (another town, or gone).
  saved: Listing[];
  // False until the copies of saved listings kept on the phone have been read, so \`saved\` may still be missing some.
  savedReady: boolean;
  // Takes in copies of saved listings from the account, so they show here too. A copy already on the phone stays.
  keepCopies: (listings: readonly Listing[]) => void;
};

const ListingsContext = createContext<Listings | null>(null);

// The one place every screen gets its listings, towns and 'now' from.
// With a server address (EXPO_PUBLIC_API_URL) they are real events near the chosen town; without one, the sample Friday in Leeds.
export function ListingsProvider({ children }: { children: ReactNode }) {
  // Read here, not once at load, so tests can set it. Metro writes the value in when it bundles.
  const apiUrl = process.env.EXPO_PUBLIC_API_URL;
  return apiUrl ? (
    <ServerListings apiUrl={apiUrl}>{children}</ServerListings>
  ) : (
    <SampleListings>{children}</SampleListings>
  );
}

// The town for a slug, else Leeds, else the first town.
function townFor(slug: string, towns: readonly Town[]): Town | null {
  return towns.find((t) => t.slug === slug) ?? towns.find((t) => t.slug === "leeds") ?? towns[0] ?? null;
}

// Sample listings are all on the phone already.
const ignoreCopies = () => {};

function SampleListings({ children }: { children: ReactNode }) {
  const { state } = usePhoneState();
  const listings = useMemo(() => sampleListings(), []);
  const towns = useMemo(() => sampleTowns(), []);
  const index = useMemo(() => new Map(listings.map((l) => [l.id, l])), [listings]);
  const byId = useCallback((id: string) => index.get(id) ?? null, [index]);
  // Sample data never changes, so there is nothing to ask for again.
  const refresh = useCallback(() => {}, []);
  const saved = useMemo(() => savedCopies(state.savedIds, index, []), [state.savedIds, index]);

  // The sample Friday is in Leeds, so a phone that has not picked a town keeps Leeds (the default townSlug).
  const town = townFor(state.townSlug, towns);
  const value = useMemo<Listings>(
    () => ({
      listings,
      towns,
      town,
      now: sampleNow,
      status: "ready",
      refresh,
      byId,
      searchArea: null,
      askArea: null,
      saved,
      savedReady: true,
      keepCopies: ignoreCopies,
    }),
    [listings, towns, town, refresh, byId, saved],
  );
  return <ListingsContext.Provider value={value}>{children}</ListingsContext.Provider>;
}

const none: Listing[] = [];
// How often to look whether a new day has started.
const dayCheckMs = 30_000;

async function readKept(townSlug: string): Promise<Listing[] | null> {
  try {
    const raw = await AsyncStorage.getItem(keptListingsKey(townSlug));
    if (!raw) return null;
    const kept = ListingsReply.safeParse(JSON.parse(raw));
    return kept.success ? kept.data.listings : null;
  } catch (error: unknown) {
    console.warn("Could not read the kept listings.", error);
    return null;
  }
}

async function readSaved(): Promise<Listing[]> {
  try {
    const raw = await AsyncStorage.getItem(savedListingsKey);
    if (!raw) return [];
    const kept = Listing.array().safeParse(JSON.parse(raw));
    return kept.success ? kept.data : [];
  } catch (error: unknown) {
    console.warn("Could not read the kept saved listings.", error);
    return [];
  }
}

// Asks our server for listings near the chosen town, keeps the last reply per town on the phone and shows it at once
// while a new one loads, so the app still works when the network is slow or gone.
function ServerListings({ apiUrl, children }: { apiUrl: string; children: ReactNode }) {
  const { state, ready } = usePhoneState();
  const location = useMyLocation();
  const towns = useMemo(() => ukTowns(), []);
  const town = townFor(shownTownSlug(state, location.point, towns), towns);
  const slug = town?.slug ?? "";
  const from = town ? measureFrom(town, location.point, towns) : null;
  const lat = from?.lat;
  const lng = from?.lng;
  // While the phone is still being found, wait for its point rather than asking twice. Location turned on but not
  // yet started ('off') counts too, since the town to show depends on the point.
  const finding = location.status === "finding" || (state.useLocation && location.status === "off");

  // The listings on hand for each town this session, fresh or kept.
  const [byTown, setByTown] = useState<Record<string, Listing[]>>({});
  const [seen, setSeen] = useState<ReadonlyMap<string, Listing>>(new Map());
  const [failedFor, setFailedFor] = useState<string | null>(null);
  const [now, setNow] = useState(() => toUkDateTime(new Date()));
  // The app can stay open for days, so 'now' moves on when a new UK day starts: the days and the free picks follow it.
  useEffect(() => {
    const timer = setInterval(() => {
      const at = new Date();
      setNow((was) => (ukDate(was) === ukDate(at) ? was : toUkDateTime(at)));
    }, dayCheckMs);
    return () => clearInterval(timer);
  }, []);
  const [attempt, setAttempt] = useState(0);
  const refresh = useCallback(() => setAttempt((n) => n + 1), []);

  const show = useCallback((townSlug: string, listings: Listing[], fresh: boolean) => {
    setByTown((all) => (fresh || !all[townSlug] ? { ...all, [townSlug]: listings } : all));
    setSeen((s) => rememberListings(s, listings));
  }, []);

  // The kept copy for the town, shown at once unless a fresh reply already came.
  useEffect(() => {
    if (!ready || !slug) return;
    let cancelled = false;
    void readKept(slug).then((kept) => {
      if (!cancelled && kept) show(slug, kept, false);
    });
    return () => {
      cancelled = true;
    };
  }, [ready, slug, show]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new attempt (refresh) asks again
  useEffect(() => {
    if (!ready || !slug || finding || lat === undefined || lng === undefined) return;
    let cancelled = false;
    setFailedFor(null);
    (async () => {
      const res = await fetch(listingsUrl(apiUrl, { lat, lng }));
      if (!res.ok) throw new Error(`The server answered ${res.status}`);
      const reply = ListingsReply.parse(await res.json());
      if (cancelled) return;
      show(slug, reply.listings, true);
      setNow(toUkDateTime(new Date()));
      await AsyncStorage.setItem(keptListingsKey(slug), JSON.stringify(reply)).catch((error: unknown) => {
        console.warn("Could not keep the listings on the phone.", error);
      });
    })().catch((error: unknown) => {
      // Expected when the network is slow or gone, so a warning, not an error report.
      console.warn("Could not get listings from the server.", error);
      if (!cancelled) setFailedFor(slug);
    });
    return () => {
      cancelled = true;
    };
  }, [apiUrl, ready, slug, finding, lat, lng, attempt, show]);

  const askArea = useCallback(
    async (point: LatLng, km: number) => {
      const res = await fetch(listingsUrl(apiUrl, point, km));
      if (!res.ok) throw new Error(`The server answered ${res.status}`);
      const { listings, sources } = ListingsReply.parse(await res.json());
      setSeen((s) => rememberListings(s, listings));
      return { listings, sources };
    },
    [apiUrl],
  );
  const searchArea = useCallback(async (point: LatLng, km: number) => (await askArea(point, km)).listings, [askArea]);

  // Copies of saved listings kept on the phone; null until read, so nothing is written over them before then.
  const [keptSaved, setKeptSaved] = useState<Listing[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    void readSaved().then((kept) => {
      if (!cancelled) setKeptSaved(kept);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  const keepCopies = useCallback((listings: readonly Listing[]) => {
    setKeptSaved((kept) => {
      const missing = listings.filter((l) => !kept?.some((k) => k.id === l.id));
      return missing.length ? [...(kept ?? none), ...missing] : kept;
    });
  }, []);
  const saved = useMemo(
    () => (keptSaved === null ? null : savedCopies(state.savedIds, seen, keptSaved)),
    [state.savedIds, seen, keptSaved],
  );
  // Each save or unsave (and each newer copy) is written at once. Wait for the saved choices too, or the defaults
  // (nothing saved) would wipe the copies.
  useEffect(() => {
    if (!ready || saved === null) return;
    AsyncStorage.setItem(savedListingsKey, JSON.stringify(saved)).catch((error: unknown) => {
      console.warn("Could not keep the saved listings on the phone.", error);
    });
  }, [ready, saved]);

  const shown = byTown[slug];
  const status = listingsStatus(shown, failedFor === slug);
  // Copies kept when the app opened or taken in from the account, so a listing unsaved on Details stays open there.
  const savedById = useMemo(() => new Map((keptSaved ?? none).map((l) => [l.id, l])), [keptSaved]);
  const byId = useCallback((id: string) => seen.get(id) ?? savedById.get(id) ?? null, [seen, savedById]);
  const value = useMemo<Listings>(
    () => ({
      listings: shown ?? none,
      towns,
      town,
      now,
      status,
      refresh,
      byId,
      searchArea,
      askArea,
      saved: saved ?? none,
      savedReady: saved !== null,
      keepCopies,
    }),
    [shown, towns, town, now, status, refresh, byId, searchArea, askArea, saved, keepCopies],
  );
  return <ListingsContext.Provider value={value}>{children}</ListingsContext.Provider>;
}

export function useListings(): Listings {
  const value = useContext(ListingsContext);
  if (!value) throw new Error("useListings must be used inside ListingsProvider");
  return value;
}
