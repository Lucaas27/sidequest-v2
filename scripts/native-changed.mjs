// Decides whether a merge needs a store build or only an over-the-air update.
import { realpathSync } from "node:fs";
import { pathToFileURL } from "node:url";

// A missing previous fingerprint means nothing was built before, so build. A build that already failed for this same
// fingerprint would most likely fail again, so it is skipped.
export function decideRelease({ previous, current, buildFailed = false }) {
  if (previous != null && previous === current) return "update";
  return buildFailed ? "skip" : "build";
}

if (process.argv[1] && pathToFileURL(realpathSync(process.argv[1])).href === import.meta.url) {
  const [previous, current, buildFailed] = process.argv.slice(2);
  if (!current) {
    console.error("usage: native-changed.mjs <previous or ''> <current> [true when its last build failed]");
    process.exit(2);
  }
  console.log(decideRelease({ previous: previous || null, current, buildFailed: buildFailed === "true" }));
}
