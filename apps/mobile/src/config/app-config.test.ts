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
  expect(plugins).toContain("expo-notifications");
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
