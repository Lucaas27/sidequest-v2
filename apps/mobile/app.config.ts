import type { ExpoConfig } from "expo/config";

// APP_VARIANT is "staging" or "production" (set by the EAS build profile). Only an explicit
// "staging" gets the staging identity and channel; anything else, unset included, is the
// production-safe choice. The developer screen is dropped from production bundles by metro.config.js.
const variant = process.env.APP_VARIANT;
const staging = variant === "staging";

// The factory fills in these values. Each sits alone on its own line, and the formatter is told to
// leave it, so a long owner, name or display name cannot make the formatter check fail.
// biome-ignore format: a long name must stay on one line
const displayName = "Sidequest";
// biome-ignore format: a long name must stay on one line
const bundleId = "co.uk.sidequest";
// biome-ignore format: a long name must stay on one line
const slug = "sidequest-v2";
// The Expo project the factory created, and the Expo account it belongs to. Until there is one the ID is a placeholder
// the staging workflow looks for, and the phone build waits.
// biome-ignore format: a long name must stay on one line
const expoProjectId = "467279e4-aa3f-4d83-b10d-5ecffea026b0";
// biome-ignore format: a long name must stay on one line
const expoOwner = "lucaas27";
// A real ID is a UUID; the placeholder must not reach extra.eas, where EAS would try to use it.
const linked = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(expoProjectId);
// The release workflow sets APP_VERSION to the release's version. Apple refuses a new build on a version it has approved,
// and anything but x.y.z would be refused too, so a value that does not look like one is ignored. The runtime version
// follows the native fingerprint, which leaves this out, so it never decides which updates a build takes.
const appVersion = /^\d{1,6}\.\d{1,6}\.\d{1,6}$/.test(process.env.APP_VERSION ?? "")
  ? process.env.APP_VERSION
  : "1.0.0";
const appName = staging ? `${displayName} (staging)` : displayName;
const appId = staging ? `${bundleId}.staging` : bundleId;

// The blue behind the Loop mark: brandColors.cobalt in packages/ui. Written out because Expo reads this file on its own;
// app-config.test.ts checks that the two match.
const cobalt = "#2347C9";

const config: ExpoConfig = {
  name: appName,
  slug,
  // EAS needs the account named when it builds with a robot token, which has no account of its own to default to.
  ...(expoOwner ? { owner: expoOwner } : {}),
  scheme: slug,
  version: appVersion,
  orientation: "portrait",
  userInterfaceStyle: "automatic",
  // Every icon is drawn by store/make-icons.mjs. Change the script and run it again instead of editing a picture.
  icon: "./assets/icon.png",
  // The app uses only standard HTTPS, so it declares no non-exempt encryption. Without this Apple holds every build at
  // "Missing Compliance" and it cannot be sent to review.
  // usesAppleSignIn turns on Sign in with Apple for the app.
  ios: { bundleIdentifier: appId, usesAppleSignIn: true, config: { usesNonExemptEncryption: false } },
  android: {
    package: appId,
    adaptiveIcon: {
      foregroundImage: "./assets/adaptive-foreground.png",
      monochromeImage: "./assets/adaptive-monochrome.png",
      backgroundColor: cobalt,
    },
  },
  plugins: [
    "expo-router",
    // Saved reminders are local notifications the phone schedules itself; nothing is pushed from our server.
    // Android shows only the shape of the icon, in this colour; without one it shows a plain square.
    ["expo-notifications", { icon: "./assets/notification-icon.png", color: cobalt }],
    // Keeps the sign-in session in the phone's keychain.
    "expo-secure-store",
    // The Continue with Apple window on iPhones. Google opens in the phone's browser window and needs nothing here.
    "expo-apple-authentication",
    // Draws the street map on the phone. The web preview uses maplibre-gl instead and needs nothing here.
    "@maplibre/maplibre-react-native",
    [
      "expo-location",
      {
        // Asked only when someone turns on 'Use my location'. Only while the app is open, never in the background.
        locationWhenInUsePermission:
          "Sidequest uses your location to show the nearest towns and how far away things are.",
        locationAlwaysAndWhenInUsePermission: false,
        locationAlwaysPermission: false,
        motionUsagePermission: false,
        locationFullAccuracyPermission: false,
      },
    ],
  ],
  // A new native fingerprint means a new build; anything else ships as an update.
  runtimeVersion: { policy: "fingerprint" },
  updates: {
    url: `https://u.expo.dev/${expoProjectId}`,
    requestHeaders: { "expo-channel-name": staging ? "staging" : "production" },
  },
  // The running app reads this to decide whether the developer screen is available.
  extra: { appVariant: variant ?? "production", ...(linked ? { eas: { projectId: expoProjectId } } : {}) },
};

export default config;
