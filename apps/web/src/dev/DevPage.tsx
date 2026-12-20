import { type DevState, devStates, listingsForState } from "@app/shared/dev";
import { useMemo, useState } from "react";
import { LandingScreen } from "../features/landing/landing.screen";
import { appName, bundleId } from "../store-links";
import { devPageEnabled } from "./dev-enabled";

export { devPageEnabled };

type State = DevState | "in stores";
const states: State[] = [...devStates, "in stores"];

// Example store pages, so the buttons can be seen as links before the app is in either store.
const liveLinks = {
  appStore: "https://apps.apple.com/gb/app/example/id123456789",
  googlePlay: "https://play.google.com/store/apps/details?id=com.example.app",
};
const noLinks = { appStore: null, googlePlay: null };
// Answers every App Store lookup with "not live", so the dev page never asks Apple.
const notLive: typeof fetch = async () => new Response(JSON.stringify({ resultCount: 0, results: [] }));

// Jump-to-state: shows the front page with fake listings for each state. Production builds do not contain this
// file (App.tsx imports it only outside production); the check below is a second guard.
export default function DevPage({ mode = import.meta.env.MODE }: { mode?: string }) {
  const [state, setState] = useState<State | undefined>(undefined);
  const listings = useMemo(() => (state && state !== "in stores" ? listingsForState(state) : undefined), [state]);
  if (!devPageEnabled(mode)) return null;
  return (
    <div data-testid="developer-page">
      <nav style={{ padding: 16 }}>
        <h1 style={{ fontSize: 20 }}>Developer</h1>
        {states.map((s) => (
          <button key={s} type="button" onClick={() => setState(s)} style={{ marginRight: 12 }}>
            Front page: {s}
          </button>
        ))}
      </nav>
      <LandingScreen
        name={appName}
        bundleId={bundleId}
        links={state === "in stores" ? liveLinks : noLinks}
        listings={listings}
        fetcher={notLive}
      />
    </div>
  );
}
