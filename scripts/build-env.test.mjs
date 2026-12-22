import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { buildEnv, withBuildEnv } from "./build-env.mjs";

const url = "https://sidequest-v2-api-production.example.workers.dev";
const original = readFileSync(new URL("../apps/mobile/eas.json", import.meta.url), "utf8");

test("the values go into the named profile and everything else stays", () => {
  const eas = JSON.parse(original);
  const out = withBuildEnv(eas, "production", { EXPO_PUBLIC_API_URL: url, APP_VERSION: "2.3.4" });
  assert.deepEqual(out.build.production.env, {
    APP_VARIANT: "production",
    EXPO_PUBLIC_API_URL: url,
    APP_VERSION: "2.3.4",
  });
  delete out.build.production.env.EXPO_PUBLIC_API_URL;
  delete out.build.production.env.APP_VERSION;
  assert.deepEqual(out, JSON.parse(original));
  // The input is left alone.
  assert.deepEqual(eas, JSON.parse(original));
});

test("a profile eas.json does not have is refused", () => {
  assert.throws(() => withBuildEnv({ build: {} }, "production", {}), /no production build profile/);
});

test("the API address must be https with nothing after the host", () => {
  const bad = [
    "http://api.example.com",
    "api.example.com",
    "https://",
    `${url}/`,
    `${url}/v1`,
    `${url}?a=1`,
    `${url}#a`,
    "https://user:pass@api.example.com",
    `${url} `,
    `${url}\nX=1`,
  ];
  for (const value of bad) {
    for (const profile of ["staging", "production"]) {
      assert.throws(
        () => buildEnv(profile, { EXPO_PUBLIC_API_URL: value, APP_VERSION: "1.2.3" }),
        /https:\/\/ address with no path/,
        JSON.stringify(value),
      );
    }
  }
});

test("the version must look like 1.2.3", () => {
  for (const value of ["1.2", "1.2.3.4", "v1.2.3", "1.2.3-beta", "1.2.3\n", "1234567.0.0"]) {
    assert.throws(
      () => buildEnv("production", { EXPO_PUBLIC_API_URL: url, APP_VERSION: value }),
      /does not look like 1\.2\.3/,
      JSON.stringify(value),
    );
  }
});

test("a live build needs the address and the version; a staging build goes on without them", () => {
  for (const missing of [undefined, ""]) {
    assert.throws(
      () => buildEnv("production", { EXPO_PUBLIC_API_URL: missing, APP_VERSION: "1.2.3" }),
      /live server's address is missing/,
    );
    assert.throws(
      () => buildEnv("production", { EXPO_PUBLIC_API_URL: url, APP_VERSION: missing }),
      /version is missing/,
    );
    assert.deepEqual(buildEnv("staging", { EXPO_PUBLIC_API_URL: missing, APP_VERSION: missing }), {});
  }
});

test("the Google client id is left out when it is empty, and nothing else from the environment gets in", () => {
  const given = { EXPO_PUBLIC_API_URL: url, APP_VERSION: "1.2.3", EXPO_TOKEN: "not-for-the-file" };
  const expected = { EXPO_PUBLIC_API_URL: url, APP_VERSION: "1.2.3" };
  assert.deepEqual(buildEnv("production", { ...given, EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: "" }), expected);
  const id = "1234-abc.apps.googleusercontent.com";
  assert.deepEqual(buildEnv("production", { ...given, EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: id }), {
    ...expected,
    EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: id,
  });
});

test("run from the command line it fills in eas.json, or stops and leaves the file alone", () => {
  const dir = mkdtempSync(`${tmpdir()}/build-env-`);
  const path = `${dir}/apps/mobile/eas.json`;
  const run = (profile, env) =>
    spawnSync(process.execPath, [fileURLToPath(new URL("build-env.mjs", import.meta.url)), profile], {
      cwd: dir,
      env: { PATH: process.env.PATH, ...env },
      encoding: "utf8",
    });
  try {
    mkdirSync(`${dir}/apps/mobile`, { recursive: true });
    writeFileSync(path, original);

    const stopped = run("production", { EXPO_PUBLIC_API_URL: "", APP_VERSION: "1.2.3" });
    assert.equal(stopped.status, 1);
    assert.match(stopped.stderr, /live server's address is missing/);
    assert.equal(run("preview", { EXPO_PUBLIC_API_URL: url }).status, 1);
    assert.equal(readFileSync(path, "utf8"), original);

    const warned = run("staging", { EXPO_PUBLIC_API_URL: "" });
    assert.equal(warned.status, 0, warned.stderr);
    assert.match(warned.stdout, /::warning::/);

    const done = run("production", { EXPO_PUBLIC_API_URL: url, APP_VERSION: "1.2.3" });
    assert.equal(done.status, 0, done.stderr);
    assert.equal(JSON.parse(readFileSync(path, "utf8")).build.production.env.EXPO_PUBLIC_API_URL, url);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
