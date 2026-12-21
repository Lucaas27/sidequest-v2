import { sampleNow, ukTowns } from "@app/shared";
import { type DevState, devStates, listingsForState } from "@app/shared/dev";
import { useMemo, useState } from "react";
import { LandingScreen } from "../features/landing/landing.screen";
import { townFromSlug, townPageListings, townPageText } from "../features/town-page/town-page.logic";
import { TownNotFound, TownPage, type TownPageState } from "../features/town-page/town-page.screen";
import { appName, bundleId } from "../store-links";
import { devPageEnabled } from "./dev-enabled";

export { devPageEnabled };

// "no sample data" shows the front page without listings, as it will be once it stops using the sample data.
type State = DevState | "in stores" | "no sample data";
const states: State[] = [...devStates, "in stores", "no sample data"];

// Example store pages, so the buttons can be seen as links before the app is in either store.
const liveLinks = {
  appStore: "https://apps.apple.com/gb/app/example/id123456789",
  googlePlay: "https://play.google.com/store/apps/details?id=com.example.app",
};
const noLinks = { appStore: null, googlePlay: null };
// Answers every App Store lookup with "not live", so the dev page never asks Apple.
const notLive: typeof fetch = async () => new Response(JSON.stringify({ resultCount: 0, results: [] }));

// The town page for Leeds, where the fake listings are, at the sample "now" (Friday 18 December 2026).
type TownDevState = TownPageState | "not found";
const townStates: TownDevState[] = ["full", "empty", "error", "not found"];
const fakeForTown: Record<TownPageState, DevState> = { full: "many", empty: "empty", error: "empty" };

function DevTownPage({ state }: { state: TownDevState }) {
  if (state === "not found") return <TownNotFound />;
  const town = townFromSlug("leeds", ukTowns());
  if (!town) return null;
  const cards = townPageListings(listingsForState(fakeForTown[state]), town, sampleNow);
  return <TownPage town={town} cards={cards} text={townPageText(town, sampleNow)} links={noLinks} state={state} />;
}

// Jump-to-state: shows the front page with fake listings for each state. Production builds do not contain this
// file (App.tsx imports it only outside production); the check below is a second guard.
export default function DevPage({ mode = import.meta.env.MODE }: { mode?: string }) {
  const [state, setState] = useState<State | undefined>(undefined);
  const [townState, setTownState] = useState<TownDevState | undefined>(undefined);
  const listings = useMemo(() => {
    if (state === "no sample data") return null;
    return state && state !== "in stores" ? listingsForState(state) : undefined;
  }, [state]);
  if (!devPageEnabled(mode)) return null;
  return (
    <div data-testid="developer-page">
      <nav style={{ padding: 16 }}>
        <h1 style={{ fontSize: 20 }}>Developer</h1>
        {states.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => {
              setState(s);
              setTownState(undefined);
            }}
            style={{ marginRight: 12 }}
          >
            Front page: {s}
          </button>
        ))}
        {townStates.map((s) => (
          <button key={s} type="button" onClick={() => setTownState(s)} style={{ marginRight: 12 }}>
            Town page: {s}
          </button>
        ))}
      </nav>
      {townState ? (
        <DevTownPage state={townState} />
      ) : (
        <LandingScreen
          name={appName}
          bundleId={bundleId}
          links={state === "in stores" ? liveLinks : noLinks}
          listings={listings}
          fetcher={notLive}
        />
      )}
    </div>
  );
}
