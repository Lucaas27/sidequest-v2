import {
  type LatLng,
  type Listing,
  ListingsReply,
  measureFrom,
  sampleListings,
  sampleNow,
  sampleTowns,
  type Town,
  toUkDateTime,
  ukTowns,
} from "@app/shared";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { keptListingsKey, listingsStatus, listingsUrl, rememberListings } from "./listings.logic";
import { useMyLocation } from "./location";
import { usePhoneState } from "./phone-state";

export type ListingsStatus = "loading" | "ready" | "error";

export type Listings = {
  listings: Listing[];
  towns: Town[];
  // The moment screens treat as now, as an ISO date with its UK offset.
  now: string;
  status: ListingsStatus;
  // Asks for the listings again.
  refresh: () => void;
  byId: (id: string) => Listing | null;
  // Asks the server for listings within km of a point, for the map's 'Search this area'. Its listings then open by id;
  // the town's own list is left alone. It rejects when the ask fails. null with sample data, which has nothing to ask.
  searchArea: ((point: LatLng, km: number) => Promise<Listing[]>) | null;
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

function SampleListings({ children }: { children: ReactNode }) {
  const listings = useMemo(() => sampleListings(), []);
  const towns = useMemo(() => sampleTowns(), []);
  const index = useMemo(() => new Map(listings.map((l) => [l.id, l])), [listings]);
  const byId = useCallback((id: string) => index.get(id) ?? null, [index]);
  // Sample data never changes, so there is nothing to ask for again.
  const refresh = useCallback(() => {}, []);

  const value = useMemo<Listings>(
    () => ({ listings, towns, now: sampleNow, status: "ready", refresh, byId, searchArea: null }),
    [listings, towns, refresh, byId],
  );
  return <ListingsContext.Provider value={value}>{children}</ListingsContext.Provider>;
}

const none: Listing[] = [];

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

// Asks our server for listings near the chosen town, keeps the last reply per town on the phone and shows it at once
// while a new one loads, so the app still works when the network is slow or gone.
function ServerListings({ apiUrl, children }: { apiUrl: string; children: ReactNode }) {
  const { state, ready } = usePhoneState();
  const location = useMyLocation();
  const towns = useMemo(() => ukTowns(), []);
  const town = towns.find((t) => t.slug === state.townSlug) ?? towns.find((t) => t.slug === "leeds") ?? towns[0];
  const slug = town?.slug ?? "";
  const from = town ? measureFrom(town, location.point, towns) : null;
  const lat = from?.lat;
  const lng = from?.lng;
  // While the phone is still being found, wait for its point rather than asking twice.
  const finding = location.status === "finding";

  // The listings on hand for each town this session, fresh or kept.
  const [byTown, setByTown] = useState<Record<string, Listing[]>>({});
  const [seen, setSeen] = useState<ReadonlyMap<string, Listing>>(new Map());
  const [failedFor, setFailedFor] = useState<string | null>(null);
  const [now, setNow] = useState(() => toUkDateTime(new Date()));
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

  const searchArea = useCallback(
    async (point: LatLng, km: number) => {
      const res = await fetch(listingsUrl(apiUrl, point, km));
      if (!res.ok) throw new Error(`The server answered ${res.status}`);
      const { listings } = ListingsReply.parse(await res.json());
      setSeen((s) => rememberListings(s, listings));
      return listings;
    },
    [apiUrl],
  );

  const shown = byTown[slug];
  const status = listingsStatus(shown, failedFor === slug);
  const byId = useCallback((id: string) => seen.get(id) ?? null, [seen]);
  const value = useMemo<Listings>(
    () => ({ listings: shown ?? none, towns, now, status, refresh, byId, searchArea }),
    [shown, towns, now, status, refresh, byId, searchArea],
  );
  return <ListingsContext.Provider value={value}>{children}</ListingsContext.Provider>;
}

export function useListings(): Listings {
  const value = useContext(ListingsContext);
  if (!value) throw new Error("useListings must be used inside ListingsProvider");
  return value;
}
