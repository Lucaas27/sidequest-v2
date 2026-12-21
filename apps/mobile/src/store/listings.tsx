import { type Listing, sampleListings, sampleNow, sampleTowns, type Town } from "@app/shared";
import { createContext, type ReactNode, useCallback, useContext, useMemo } from "react";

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
};

const ListingsContext = createContext<Listings | null>(null);

// The one place every screen gets its listings, towns and 'now' from.
// Goal 1 runs on sample data: a fixed Friday evening in Leeds, no calls to the internet.
// Real listings replace these here, and no screen has to change.
export function ListingsProvider({ children }: { children: ReactNode }) {
  const listings = useMemo(() => sampleListings(), []);
  const towns = useMemo(() => sampleTowns(), []);
  const index = useMemo(() => new Map(listings.map((l) => [l.id, l])), [listings]);
  const byId = useCallback((id: string) => index.get(id) ?? null, [index]);
  // Sample data never changes, so there is nothing to ask for again yet.
  const refresh = useCallback(() => {}, []);

  const value = useMemo<Listings>(
    () => ({ listings, towns, now: sampleNow, status: "ready", refresh, byId }),
    [listings, towns, refresh, byId],
  );
  return <ListingsContext.Provider value={value}>{children}</ListingsContext.Provider>;
}

export function useListings(): Listings {
  const value = useContext(ListingsContext);
  if (!value) throw new Error("useListings must be used inside ListingsProvider");
  return value;
}
