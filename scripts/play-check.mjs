// Keeps the Google Play listing (apps/mobile/store/google-play/listing.json) and its pictures inside Google's limits.
// The owner copies them into Play Console by hand. The limits were read on 22 December 2026 from
// support.google.com/googleplay/android-developer/answer/9859152 (text) and /answer/9866151 (pictures).
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { readPngSize, strings } from "./store-check.mjs";

const TEXT_LIMITS = [
  { field: "title", name: "title", limit: 30 },
  { field: "shortDescription", name: "short description", limit: 80 },
  { field: "fullDescription", name: "full description", limit: 4000 },
];
const ALT_TEXT_LIMIT = 140;
// Google shows an app in its bigger recommendations only with 4 or more; 8 is the most it takes.
const FEWEST_SHOTS = 4;
const MOST_SHOTS = 8;
const MB = 1024 * 1024;
// How a PNG says whether it has a see-through channel: byte 25 of the file.
const SOLID = 2;
const SEE_THROUGH = 6;
// Google asks for a see-through channel on the icon and refuses one on the others. It gives no file limit for the
// banner, so the one for screenshots is used.
const ICON = { width: 512, height: 512, colourType: SEE_THROUGH, most: MB };
const BANNER = { width: 1024, height: 500, colourType: SOLID, most: 8 * MB };
const SHOT = { width: 1080, height: 1920, colourType: SOLID, most: 8 * MB };
const OTHER_STORE = /\b(apple|app store|iphone|ipad|ios)\b/i;

const isBlank = (text) => typeof text !== "string" || text.trim() === "";

function readPictureFile(path) {
  const bytes = readFileSync(path);
  return { ...readPngSize(bytes), colourType: bytes[25], fileSize: bytes.length };
}

// Returns the problems in plain words; an empty list means the listing is fine. Picture paths are relative to
// apps/mobile, which is `baseDir`.
export function checkPlay(listing, readPicture = readPictureFile, baseDir = ".") {
  const problems = [];

  for (const { field, name, limit } of TEXT_LIMITS) {
    const text = listing?.[field];
    if (isBlank(text)) problems.push(`The ${name} is missing.`);
    else if (text.length > limit) problems.push(`The ${name} is over ${limit} characters.`);
  }
  if (isBlank(listing?.category)) problems.push("The category is missing.");

  const checkPicture = (file, name, rules) => {
    if (isBlank(file)) {
      problems.push(`The ${name} is missing.`);
      return;
    }
    let picture;
    try {
      picture = readPicture(resolve(baseDir, file));
    } catch {
      problems.push(`${file} is missing or is not a PNG file.`);
      return;
    }
    const { width, height, colourType, fileSize } = picture;
    if (width !== rules.width || height !== rules.height) {
      problems.push(`${file} is ${width}x${height}; it must be ${rules.width}x${rules.height}.`);
    }
    if (colourType !== rules.colourType) {
      problems.push(`${file} must ${rules.colourType === SOLID ? "not " : ""}have a see-through channel.`);
    }
    if (fileSize > rules.most) problems.push(`${file} is too big; the most is ${rules.most / MB} MB.`);
  };
  const checkAltText = (picture, name) => {
    if (isBlank(picture?.altText)) problems.push(`The ${name} has no altText.`);
    else if (picture.altText.length > ALT_TEXT_LIMIT) {
      problems.push(`The altText of the ${name} is over ${ALT_TEXT_LIMIT} characters.`);
    }
  };

  checkPicture(listing?.icon, "icon", ICON);
  if (listing?.featureGraphic) {
    checkPicture(listing.featureGraphic.file, "banner", BANNER);
    checkAltText(listing.featureGraphic, "banner");
  } else {
    problems.push("The banner is missing.");
  }

  if (Array.isArray(listing?.screenshots)) {
    const shots = listing.screenshots;
    if (shots.length < FEWEST_SHOTS || shots.length > MOST_SHOTS) {
      problems.push(`There are ${shots.length} screenshots; use ${FEWEST_SHOTS} to ${MOST_SHOTS}.`);
    }
    for (const [index, shot] of shots.entries()) {
      checkPicture(shot?.file, `screenshot ${index + 1}`, SHOT);
      checkAltText(shot, `screenshot ${index + 1}`);
    }
  } else {
    problems.push("The screenshots must be a list.");
  }

  for (const text of strings(listing)) {
    if (text.includes("@")) problems.push(`A value contains an "@": ${text.slice(0, 40)}`);
    const named = text.match(OTHER_STORE);
    if (named) problems.push(`The listing names Apple, its phones or its store: ${named[0]}`);
  }
  return problems;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const mobile = resolve(dirname(fileURLToPath(import.meta.url)), "../apps/mobile");
  let problems;
  try {
    const listing = JSON.parse(readFileSync(resolve(mobile, "store/google-play/listing.json"), "utf8"));
    problems = checkPlay(listing, undefined, mobile);
  } catch (error) {
    problems = [`listing.json cannot be read: ${error.message}`];
  }
  if (problems.length > 0) {
    for (const problem of problems) console.error(problem);
    process.exit(1);
  }
}
