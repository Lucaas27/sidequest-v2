import { brandColors } from "@app/ui";

// The phone app is type checked without Node's own types, so the few parts used here are named by hand.
declare const __dirname: string;
const { readFileSync } = require("node:fs") as { readFileSync: (path: string) => Uint8Array };
const { readPngSize } = require("../../../../scripts/store-check.mjs") as {
  readPngSize: (bytes: Uint8Array) => { width: number; height: number };
};

// The version the phone app carries comes from the release; Apple refuses a new build on an approved version.
function configWith(version: string | undefined) {
  const before = process.env.APP_VERSION;
  if (version === undefined) delete process.env.APP_VERSION;
  else process.env.APP_VERSION = version;
  try {
    let found: { version?: string; runtimeVersion?: unknown } = {};
    jest.isolateModules(() => {
      found = require("../../app.config").default;
    });
    return found;
  } finally {
    if (before === undefined) delete process.env.APP_VERSION;
    else process.env.APP_VERSION = before;
  }
}

test("the version is the release's, when APP_VERSION is x.y.z", () => {
  expect(configWith("2.14.3").version).toBe("2.14.3");
});

test("the version is 1.0.0 without APP_VERSION or with a value that is not x.y.z", () => {
  for (const value of [undefined, "", "1.4", "v1.4.2", "1.4.2-beta", "1.4.2\n", "1.2.3.4", "../1.0.0"]) {
    expect(configWith(value).version).toBe("1.0.0");
  }
});

test("the runtime version follows the native fingerprint, so the version never decides which updates a build takes", () => {
  expect(configWith("3.0.0").runtimeVersion).toEqual({ policy: "fingerprint" });
});

test("asks for location only while the app is in use, and says why in plain words", () => {
  const { plugins } = configWith(undefined) as { plugins?: unknown[] };
  const location = plugins?.find((p) => Array.isArray(p) && p[0] === "expo-location") as
    | [string, { locationWhenInUsePermission?: string; locationAlwaysAndWhenInUsePermission?: unknown }]
    | undefined;
  expect(location?.[1].locationWhenInUsePermission).toMatch(/nearest/);
  // No background location: the app never asks to follow someone around.
  expect(location?.[1].locationAlwaysAndWhenInUsePermission).toBe(false);
});

test("carries the notifications module, so saved reminders can come on the phone", () => {
  const { plugins } = configWith(undefined) as { plugins?: unknown[] };
  expect(plugins?.map((p) => (Array.isArray(p) ? p[0] : p))).toContain("expo-notifications");
});

test("carries the secure store module, so a sign-in is kept safely on the phone", () => {
  const { plugins } = configWith(undefined) as { plugins?: unknown[] };
  expect(plugins).toContain("expo-secure-store");
});

test("can use Sign in with Apple", () => {
  const { plugins, ios } = configWith(undefined) as { plugins?: unknown[]; ios?: { usesAppleSignIn?: boolean } };
  expect(plugins).toContain("expo-apple-authentication");
  expect(ios?.usesAppleSignIn).toBe(true);
});

test("carries the street map module, so the phone can draw the streets", () => {
  const { plugins } = configWith(undefined) as { plugins?: unknown[] };
  expect(plugins).toContain("@maplibre/maplibre-react-native");
});

type IconSettings = {
  icon?: string;
  android?: { adaptiveIcon?: { foregroundImage?: string; monochromeImage?: string; backgroundColor?: string } };
  plugins?: unknown[];
};

// The colour type sits at byte 25 of a PNG: 2 is plain colour with no see-through channel, 6 is colour with one.
function png(path: string | undefined) {
  if (!path) throw new Error("no picture is set");
  const bytes = readFileSync(`${__dirname}/../../${path}`);
  return { ...readPngSize(bytes), colourType: bytes[25] };
}

test("the iPhone icon is a 1024 square with no see-through channel, which Apple would refuse", () => {
  const { icon } = configWith(undefined) as IconSettings;
  expect(png(icon)).toEqual({ width: 1024, height: 1024, colourType: 2 });
});

test("the Android icon has a see-through mark on cobalt, and a one-colour mark for themed icons", () => {
  const adaptive = (configWith(undefined) as IconSettings).android?.adaptiveIcon;
  expect(adaptive?.backgroundColor).toBe(brandColors.cobalt);
  expect(png(adaptive?.foregroundImage)).toEqual({ width: 1024, height: 1024, colourType: 6 });
  expect(png(adaptive?.monochromeImage)).toEqual({ width: 1024, height: 1024, colourType: 6 });
});

test("Android reminders have their own see-through icon, tinted cobalt", () => {
  const { plugins } = configWith(undefined) as IconSettings;
  const entry = plugins?.find((p) => Array.isArray(p) && p[0] === "expo-notifications") as
    | [string, { icon?: string; color?: string }]
    | undefined;
  expect(entry?.[1].color).toBe(brandColors.cobalt);
  expect(png(entry?.[1].icon)).toEqual({ width: 96, height: 96, colourType: 6 });
});

test("the Google Play icon is a 512 square with a see-through channel, which Google asks for", () => {
  expect(png("./store/google-play/icon.png")).toEqual({ width: 512, height: 512, colourType: 6 });
});
