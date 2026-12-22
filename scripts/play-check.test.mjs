import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { bookingFeeText } from "../packages/shared/src/format.logic.ts";
import { dailyFreePicks } from "../packages/shared/src/free-limit.logic.ts";
import { checkPlay } from "./play-check.mjs";

const mobile = fileURLToPath(new URL("../apps/mobile", import.meta.url));
const read = (path) => JSON.parse(readFileSync(`${mobile}/${path}`, "utf8"));
const listing = () => read("store/google-play/listing.json");
const solid = 2;
const seeThrough = 6;
// Stands in for the files, so a test can say what size a picture is.
const goodPicture = (path) => {
  if (path.endsWith("icon.png")) return { width: 512, height: 512, colourType: seeThrough, fileSize: 1000 };
  if (path.endsWith("feature-graphic.png")) return { width: 1024, height: 500, colourType: solid, fileSize: 1000 };
  return { width: 1080, height: 1920, colourType: solid, fileSize: 1000 };
};
const but = (name, patch) => (path) => ({ ...goodPicture(path), ...(path.endsWith(name) ? patch : {}) });
const check = (patch, readPicture = goodPicture) => checkPlay({ ...listing(), ...patch }, readPicture);
const shots = (n) => Array.from({ length: n }, (_, i) => ({ file: `shots/${i}.png`, altText: "A screen" }));

test("the listing in the repository passes with the real pictures", () => {
  assert.deepEqual(checkPlay(listing(), undefined, mobile), []);
});
test("the title is the App Store title", () => {
  assert.equal(listing().title, "Sidequest: What's On Near Me");
  assert.equal(listing().title, read("store.config.json").apple.info["en-GB"].title);
});
test("the six pictures are the App Store's six screens, in the same order", () => {
  const names = (paths) => paths.map((path) => path.split("/").at(-1));
  assert.deepEqual(
    names(listing().screenshots.map(({ file }) => file)),
    names(read("store.config.json").apple.info["en-GB"].screenshots.APP_IPHONE_67),
  );
});
test("the full description gives the booking fee and the free picks in the app's own words", () => {
  const { fullDescription } = listing();
  const [opens, ...fee] = bookingFeeText("skiddle").split(/(?<=\.) /);
  assert.ok(fullDescription.includes(opens.replace("Skiddle’s", "Skiddle’s or Viator’s")), opens);
  assert.ok(fullDescription.includes(fee.join(" ")), fee.join(" "));
  const friday = dailyFreePicks("2026-12-18T12:00:00Z");
  const saturday = dailyFreePicks("2026-12-19T12:00:00Z");
  const limit = `Without an account you can open ${friday} picks a day, or ${saturday} a day on Saturdays and Sundays.`;
  assert.ok(fullDescription.includes(limit), limit);
});
test("text at Google's limits passes and one character more fails", () => {
  for (const [field, limit] of [
    ["title", 30],
    ["shortDescription", 80],
    ["fullDescription", 4000],
  ]) {
    assert.deepEqual(check({ [field]: "a".repeat(limit) }), [], field);
    const found = check({ [field]: "a".repeat(limit + 1) });
    assert.equal(found.length, 1, field);
    assert.match(found[0], new RegExp(`over ${limit} characters`));
  }
});
test("missing or empty text fails", () => {
  for (const field of ["title", "shortDescription", "fullDescription", "category"]) {
    assert.equal(check({ [field]: " " }).length, 1, field);
    assert.equal(check({ [field]: undefined }).length, 1, field);
  }
});
test("an @ anywhere fails, in a value or a name", () => {
  assert.equal(check({ fullDescription: "write to me@mail.test" }).length, 1);
  assert.equal(check({ extra: { "me@mail.test": ["x"] } }).length, 1);
});
test("naming Apple, its phones or its store fails, and words that only look alike pass", () => {
  for (const text of ["From Apple", "On the App Store", "For iPhone and iPad", "Also on iOS"]) {
    assert.equal(check({ fullDescription: text }).length, 1, text);
  }
  assert.deepEqual(check({ fullDescription: "Curios, pineapple and applause" }), []);
});
test("4 and 8 pictures pass; 0, 3 and 9 fail, and so does something that is not a list", () => {
  for (const n of [4, 8]) assert.deepEqual(check({ screenshots: shots(n) }), [], String(n));
  for (const n of [0, 3, 9]) assert.equal(check({ screenshots: shots(n) }).length, 1, String(n));
  assert.equal(check({ screenshots: "a.png" }).length, 1);
  assert.equal(check({ screenshots: undefined }).length, 1);
});
test("a picture of the wrong size fails and is named with its size", () => {
  for (const [name, patch, said] of [
    ["3-map.png", { width: 1290, height: 2796 }, /3-map\.png is 1290x2796; it must be 1080x1920/],
    ["feature-graphic.png", { height: 512 }, /feature-graphic\.png is 1024x512; it must be 1024x500/],
    ["icon.png", { width: 1024, height: 1024 }, /icon\.png is 1024x1024; it must be 512x512/],
  ]) {
    const found = check({}, but(name, patch));
    assert.equal(found.length, 1, name);
    assert.match(found[0], said);
  }
});
test("a see-through banner or screenshot fails, and so does an icon without the channel", () => {
  assert.match(check({}, but("feature-graphic.png", { colourType: seeThrough })).join(), /feature-graphic\.png/);
  assert.match(check({}, but("1-explore.png", { colourType: seeThrough })).join(), /1-explore\.png/);
  assert.match(check({}, but("icon.png", { colourType: solid })).join(), /icon\.png/);
});
test("a file over Google's size limit fails", () => {
  assert.match(check({}, but("icon.png", { fileSize: 1024 * 1024 + 1 })).join(), /icon\.png is too big/);
  assert.match(check({}, but("2-quiz.png", { fileSize: 8 * 1024 * 1024 + 1 })).join(), /2-quiz\.png is too big/);
});
test("each picture needs a description for screen readers of 140 characters or fewer", () => {
  const banner = (altText) => ({ featureGraphic: { ...listing().featureGraphic, altText } });
  assert.deepEqual(check(banner("a".repeat(140))), []);
  assert.equal(check(banner("a".repeat(141))).length, 1);
  assert.equal(check(banner("")).length, 1);
});
test("a missing picture fails and is named", () => {
  const found = checkPlay({ ...listing(), icon: "store/google-play/nothing.png" }, undefined, mobile);
  assert.equal(found.length, 1);
  assert.match(found[0], /nothing\.png is missing or is not a PNG file/);
  assert.equal(check({ icon: undefined }).length, 1);
  assert.equal(check({ featureGraphic: undefined }).length, 1);
});
test("running the script on the repository exits 0, and the check script runs it", () => {
  const script = fileURLToPath(new URL("./play-check.mjs", import.meta.url));
  const result = spawnSync(process.execPath, [script], { encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  const root = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  assert.match(root.scripts.check, /&& node scripts\/play-check\.mjs/);
});
