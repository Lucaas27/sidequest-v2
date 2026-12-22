import { lazy, Suspense } from "react";
import { LandingScreen } from "./features/landing/landing.screen";
import { appName, bundleId, storeCountry, storeLinks } from "./store-links";

// Vite replaces import.meta.env.MODE at build time, so in a production build this is `null` and
// the dev page chunk is never emitted. Only a literal comparison with the constant is removed.
const DevPage = import.meta.env.MODE !== "production" ? lazy(() => import("./dev/DevPage")) : null;

// Two pages, no router library: `/dev` is the developer page where it exists, and every other address shows the
// front page.
export function App({
  path = window.location.pathname,
  mode = import.meta.env.MODE,
}: {
  path?: string;
  mode?: string;
}) {
  if (path === "/dev" && DevPage && mode !== "production") {
    return (
      <Suspense fallback={null}>
        <DevPage mode={mode} />
      </Suspense>
    );
  }
  return (
    <LandingScreen
      name={appName}
      bundleId={bundleId}
      links={storeLinks}
      country={storeCountry}
      countsUrl="/town-counts.json"
      linksUrl="/whats-on/store-links.json"
    />
  );
}
