import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { bookingFeeText } from "../packages/shared/src/format.logic.ts";
import { dailyFreePicks } from "../packages/shared/src/free-limit.logic.ts";
import { checkStore, readPngSize } from "./store-check.mjs";

const starting = () =>
  JSON.parse(readFileSync(fileURLToPath(new URL("../apps/mobile/store.config.json", import.meta.url)), "utf8"));
const good = () => ({ width: 1290, height: 2796 });
const shots = (n) => Array.from({ length: n }, (_, i) => `store/screenshots/${i}.png`);
const withInfo = (patch) => {
  const config = starting();
  Object.assign(config.apple.info["en-GB"], patch);
  return config;
};

test("the listing in the repository passes", () => {
  assert.deepEqual(checkStore(starting(), good), []);
});
test("the real listing has six iPhone screenshots, in order, and passes with the real files", () => {
  const mobile = fileURLToPath(new URL("../apps/mobile", import.meta.url));
  const config = starting();
  assert.deepEqual(config.apple.info["en-GB"].screenshots.APP_IPHONE_67, [
    "store/screenshots/1-explore.png",
    "store/screenshots/2-quiz.png",
    "store/screenshots/3-map.png",
    "store/screenshots/4-details.png",
    "store/screenshots/5-saved.png",
    "store/screenshots/6-dark.png",
  ]);
  assert.deepEqual(checkStore(config, undefined, mobile), []);
});
test("the title and subtitle are the approved ones and fit Apple's 30 characters", () => {
  const { title, subtitle } = starting().apple.info["en-GB"];
  assert.equal(title, "Sidequest: What's On Near Me");
  assert.equal(subtitle, "Events & activities");
  assert.ok(title.length <= 30 && subtitle.length <= 30);
});
test("the description says who takes the booking and the fee, in the app's own words", () => {
  const { description } = starting().apple.info["en-GB"];
  const [opens, ...fee] = bookingFeeText("skiddle").split(/(?<=\.) /);
  assert.ok(description.includes(opens.replace("Skiddle’s", "Skiddle’s or Viator’s")), opens);
  assert.ok(description.includes(fee.join(" ")), fee.join(" "));
});
test("the description and the review notes give the real number of free picks a day", () => {
  const { info, review } = starting().apple;
  const friday = dailyFreePicks("2026-12-18T12:00:00Z");
  const saturday = dailyFreePicks("2026-12-19T12:00:00Z");
  const limit = `Without an account you can open ${friday} picks a day, or ${saturday} a day on Saturdays and Sundays.`;
  assert.ok(info["en-GB"].description.includes(limit), limit);
  assert.ok(review.notes.includes(limit), limit);
});
test("Apple is told a sign-in is needed and how to do it, in the app's own words and without a code", () => {
  const { demoRequired, notes } = starting().apple.review;
  assert.equal(demoRequired, true);
  const sheet = readFileSync(new URL("../apps/mobile/src/features/profile/profile.logic.ts", import.meta.url), "utf8");
  for (const words of ["Sign in or join free", "Email me a link", "Sign in"]) {
    assert.ok(sheet.includes(`"${words}"`), `the app says ${words}`);
    assert.ok(notes.includes(`tap ${words}`), words);
  }
  assert.ok(notes.includes("app-review@example.com"));
  assert.doesNotMatch(notes, /\d{6}/);
});
test("the listing never names another app store, which Apple refuses", () => {
  assert.doesNotMatch(JSON.stringify(starting()), /google play|android/i);
});
test("no keyword repeats a word of the title or subtitle", () => {
  const { title, subtitle, keywords } = starting().apple.info["en-GB"];
  const words = (text) => text.toLowerCase().match(/[a-z']+/g) ?? [];
  const used = new Set(words(`${title} ${subtitle}`));
  assert.deepEqual(
    keywords.flatMap(words).filter((word) => used.has(word)),
    [],
  );
});
test("starter text left in any field fails and is named", () => {
  for (const patch of [
    { subtitle: "A short line about the app" },
    { description: "Describe what the app does and who it is for." },
    { description: "Go off script. describe what the APP does" },
    { keywords: ["app"] },
  ]) {
    const found = checkStore(withInfo(patch), good);
    assert.equal(found.length, 1, JSON.stringify(patch));
    assert.match(found[0], /starter/);
  }
  const config = starting();
  config.apple.review.notes = "Describe how to reach the main features.";
  assert.match(checkStore(config, good).join(), /starter text: Describe how to reach the main features/);
});
const ready = { APP_IPHONE_67: shots(3) };
test("a 31-character title or subtitle passes with 0 screenshots and fails with 3", () => {
  const none = { APP_IPHONE_67: [] };
  const long = { title: "a".repeat(31), subtitle: "b".repeat(31) };
  assert.deepEqual(checkStore(withInfo({ ...long, screenshots: none }), good), []);
  assert.deepEqual(checkStore(withInfo({ title: "a".repeat(30), screenshots: ready }), good), []);
  assert.equal(checkStore(withInfo({ title: "a".repeat(31), screenshots: ready }), good).length, 1);
  assert.equal(checkStore(withInfo({ subtitle: "b".repeat(31), screenshots: ready }), good).length, 1);
});
test("screenshots that are not a list are reported, not thrown on", () => {
  assert.deepEqual(checkStore(withInfo({ screenshots: { APP_IPHONE_67: "a.png" } }), good), [
    "The screenshots must be a list.",
  ]);
});
test("100 characters of keywords pass and 101 fail", () => {
  const fit = ["a".repeat(49), "b".repeat(50)]; // 49 + comma + 50
  assert.deepEqual(checkStore(withInfo({ keywords: fit }), good), []);
  assert.equal(checkStore(withInfo({ keywords: ["a".repeat(50), "b".repeat(50)] }), good).length, 1);
});
test("a description over 4000 characters fails", () => {
  assert.equal(checkStore(withInfo({ description: "a".repeat(4001) }), good).length, 1);
});
test("0, 3 and 10 screenshots pass; 2 and 11 fail", () => {
  for (const n of [0, 3, 10]) {
    assert.deepEqual(checkStore(withInfo({ screenshots: { APP_IPHONE_67: shots(n) } }), good), [], String(n));
  }
  for (const n of [1, 2, 11]) {
    assert.equal(checkStore(withInfo({ screenshots: { APP_IPHONE_67: shots(n) } }), good).length, 1, String(n));
  }
});
test("a 1290x2795 screenshot fails and names the file", () => {
  const found = checkStore(withInfo({ screenshots: { APP_IPHONE_67: shots(3) } }), (path) =>
    path.endsWith("1.png") ? { width: 1290, height: 2795 } : good(),
  );
  assert.equal(found.length, 1);
  assert.match(found[0], /1\.png/);
  assert.match(found[0], /1290x2795/);
});
test("a missing or unreadable screenshot fails", () => {
  const found = checkStore(withInfo({ screenshots: { APP_IPHONE_67: shots(3) } }), () => {
    throw new Error("nope");
  });
  assert.equal(found.length, 3);
});
test("review contact and demo fields fail", () => {
  for (const key of ["firstName", "lastName", "phone", "email", "demoUsername", "demoPassword"]) {
    const config = starting();
    config.apple.review[key] = "x";
    assert.ok(
      checkStore(config, good).some((p) => p.includes(key)),
      key,
    );
  }
});
test("privacy and support addresses fail", () => {
  for (const key of ["privacyPolicyUrl", "supportUrl"]) {
    assert.ok(
      checkStore(withInfo({ [key]: "https://x.test" }), good).some((p) => p.includes(key)),
      key,
    );
  }
});
test("an email address anywhere fails, except the reviewer's", () => {
  assert.equal(checkStore(withInfo({ description: "write to me@mail.com" }), good).length, 1);
  const config = starting();
  config.apple.review.notes = "a nested@place.test";
  assert.equal(checkStore(config, good).length, 1);
  config.apple.review.notes = "Sign in as app-review@example.com";
  assert.deepEqual(checkStore(config, good), []);
  config.apple.review.notes = "app-review@example.com and other@x.test";
  assert.equal(checkStore(config, good).length, 1);
});
test("an email address in an object key fails too", () => {
  const config = starting();
  config.apple.review.notes = { "who@mail.test": "x" };
  assert.equal(checkStore(config, good).length, 1);
  config.apple.review.notes = { "app-review@example.com": "x" };
  assert.deepEqual(checkStore(config, good), []);
});
test("readPngSize reads width then height after the signature", () => {
  const png = Buffer.alloc(24);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(png);
  png.writeUInt32BE(1290, 16);
  png.writeUInt32BE(2796, 20);
  assert.deepEqual(readPngSize(png), { width: 1290, height: 2796 });
  png[1] = 0;
  assert.throws(() => readPngSize(png));
  assert.throws(() => readPngSize(Buffer.alloc(10)));
});
test("running the script on the listing in the repository exits 0", () => {
  const result = spawnSync(process.execPath, [fileURLToPath(new URL("./store-check.mjs", import.meta.url))], {
    encoding: "utf8",
  });
  assert.equal(result.status, 0, result.stderr);
});

test("the app config declares no non-exempt encryption, so Apple does not hold builds for compliance", () => {
  const config = readFileSync(new URL("../apps/mobile/app.config.ts", import.meta.url), "utf8");
  assert.match(config, /config:\s*\{\s*usesNonExemptEncryption:\s*false\s*\}/);
});
