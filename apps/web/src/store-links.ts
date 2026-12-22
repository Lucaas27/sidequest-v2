// The factory fills in the name and the bundle ID. Each sits alone on its line and the formatter leaves it, so a long
// name cannot fail the check.
// biome-ignore format: a long name must stay on one line
export const appName = "Sidequest";
// biome-ignore format: a long name must stay on one line
export const bundleId = "co.uk.sidequest";
// How a link opens the app, as in sidequest-v2://listing/<id>. The same as `scheme` in apps/mobile/app.config.ts.
export const appScheme = "sidequest-v2";

// The front page finds the App Store link itself: it asks Apple for the app by its bundle ID in the `storeCountry`
// storefront, and until the app is live there it says "coming soon". The country is a two-letter code as Apple spells
// it ("gb" is the UK, "us" the US). Set `appStore` to the store page's https address only if the lookup cannot find
// the app. Google Play has no such lookup: set `googlePlay` to the store page's https address once the app is there.
export const storeCountry = "gb";
export const storeLinks: { appStore: string | null; googlePlay: string | null } = { appStore: null, googlePlay: null };
