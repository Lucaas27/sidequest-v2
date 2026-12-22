import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { buildEnv, withBuildEnv } from "./build-env.mjs";
import { nativeFingerprint } from "./fingerprint.mjs";

const mobile = fileURLToPath(new URL("../apps/mobile", import.meta.url));

test("fingerprint of apps/mobile is stable", { timeout: 120000 }, async () => {
  const a = await nativeFingerprint(mobile);
  const b = await nativeFingerprint(mobile);
  assert.ok(a.length > 0);
  assert.equal(a, b);
});

test("changing the iOS bundle identifier changes the hash", { timeout: 120000 }, async () => {
  const dir = mkdtempSync(join(fileURLToPath(new URL("..", import.meta.url)), ".fp-fixture-"));
  try {
    const write = (id) => {
      writeFileSync(
        join(dir, "package.json"),
        JSON.stringify({ name: "fx", version: "1.0.0", dependencies: { expo: "*" } }),
      );
      writeFileSync(
        join(dir, "app.json"),
        JSON.stringify({ expo: { name: "fx", slug: "fx", ios: { bundleIdentifier: id } } }),
      );
    };
    write("com.example.one");
    const one = await nativeFingerprint(dir);
    write("com.example.two");
    assert.notEqual(await nativeFingerprint(dir), one);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the values written into eas.json for a build do not change the hash", { timeout: 120000 }, async () => {
  // A changed hash would make every release a new store build, and would keep updates from reaching that build.
  const dir = mkdtempSync(join(fileURLToPath(new URL("..", import.meta.url)), ".fp-fixture-"));
  try {
    cpSync(mobile, dir, { recursive: true, filter: (from) => !/node_modules|[\\/](?:dist|\.expo)$/.test(from) });
    const before = await nativeFingerprint(dir);
    const path = join(dir, "eas.json");
    let eas = JSON.parse(readFileSync(path, "utf8"));
    for (const profile of ["staging", "production"]) {
      const values = buildEnv(profile, {
        EXPO_PUBLIC_API_URL: "https://api.example.com",
        APP_VERSION: "2.3.4",
        EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: "1234-abc.apps.googleusercontent.com",
      });
      eas = withBuildEnv(eas, profile, values);
    }
    writeFileSync(path, JSON.stringify(eas));
    assert.equal(await nativeFingerprint(dir), before);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
