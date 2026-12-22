import { mapCamera, mapStreets } from "./src/test/maplibre.fake";
import { phone } from "./src/test/notifications.fake";
import { provider } from "./src/test/provider-sign-in.fake";
import { keychain } from "./src/test/secure-store.fake";

// The phone's notification centre is stood in for in every test (see src/test/notifications.fake.ts).
jest.mock("expo-notifications", () => require("./src/test/notifications.fake").notificationsModule);
// So is the phone's keychain, where the sign-in session is kept (see src/test/secure-store.fake.ts).
jest.mock("expo-secure-store", () => require("./src/test/secure-store.fake").secureStoreModule);
// And the windows Apple and Google sign-in open, with the phone's crypto (see src/test/provider-sign-in.fake.ts).
jest.mock("expo-apple-authentication", () => require("./src/test/provider-sign-in.fake").appleModule);
jest.mock("expo-web-browser", () => require("./src/test/provider-sign-in.fake").webBrowserModule);
jest.mock("expo-crypto", () => require("./src/test/provider-sign-in.fake").cryptoModule);
// And the map the phone draws (see src/test/maplibre.fake.tsx).
jest.mock("@maplibre/maplibre-react-native", () => require("./src/test/maplibre.fake").maplibreModule);

// A store build carries its address scheme from app.config.ts; jest does not read that file, and Better Auth's Expo
// plugin (through expo-linking) needs it to name the app on each sign-in call. Tests run as a store build with
// only that scheme.
jest.mock("expo-constants", () => {
  const actual = jest.requireActual("expo-constants");
  const constants = Object.create(actual.default, {
    expoConfig: { value: { scheme: "sidequest-v2" } },
    executionEnvironment: { value: "standalone" },
  });
  return { ...actual, __esModule: true, default: constants };
});

beforeEach(() => {
  phone.reset();
  keychain.reset();
  provider.reset();
  mapCamera.reset();
  mapStreets.reset();
});
