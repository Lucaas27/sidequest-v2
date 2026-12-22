// Puts the values a phone build needs into its profile in eas.json, just before the build starts.
//
// EAS Build bundles the app on its own servers with the profile's env and does not see the workflow's settings, so
// without this a fresh build has no server address and shows sample listings. The file is changed only in the
// workflow's throwaway checkout and never committed. The values end up in the app, so they must all be public.
//
// Reads EXPO_PUBLIC_API_URL, APP_VERSION and EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID from the environment and leaves out the
// empty ones. A production build stops without the address and the version; a staging build goes on.
//
// Run from the repository root: node scripts/build-env.mjs staging|production
import { readFileSync, realpathSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

// The same shape app.config.ts accepts.
const VERSION = /^\d{1,6}\.\d{1,6}\.\d{1,6}$/;

function isBareHttps(value) {
  return URL.canParse(value) && new URL(value).protocol === "https:" && new URL(value).origin === value;
}

export function buildEnv(profile, env) {
  const { EXPO_PUBLIC_API_URL: apiUrl, APP_VERSION: version, EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: googleClientId } = env;
  if (profile === "production") {
    if (!apiUrl) throw new Error("The live server's address is missing, so the store build was not started.");
    if (!version) throw new Error("The version is missing, so the store build was not started.");
  }
  if (apiUrl && !isBareHttps(apiUrl)) throw new Error("The API address must be an https:// address with no path.");
  if (version && !VERSION.test(version)) throw new Error("The version does not look like 1.2.3.");
  return {
    ...(apiUrl ? { EXPO_PUBLIC_API_URL: apiUrl } : {}),
    ...(version ? { APP_VERSION: version } : {}),
    ...(googleClientId ? { EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: googleClientId } : {}),
  };
}

export function withBuildEnv(eas, profile, values) {
  const current = eas.build?.[profile];
  if (!current) throw new Error(`eas.json has no ${profile} build profile.`);
  return {
    ...eas,
    build: { ...eas.build, [profile]: { ...current, env: { ...current.env, ...values } } },
  };
}

function main() {
  const profile = process.argv[2];
  if (profile !== "staging" && profile !== "production") throw new Error("Say staging or production.");
  const values = buildEnv(profile, process.env);
  if (!values.EXPO_PUBLIC_API_URL) {
    console.log(
      "::warning::The staging API address is missing; this build shows sample listings until its next update.",
    );
  }
  const path = "apps/mobile/eas.json";
  const eas = withBuildEnv(JSON.parse(readFileSync(path, "utf8")), profile, values);
  writeFileSync(path, `${JSON.stringify(eas, null, 2)}\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
