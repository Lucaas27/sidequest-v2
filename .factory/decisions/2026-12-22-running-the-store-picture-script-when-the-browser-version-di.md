# Running the store picture script when the browser version differs

Recorded 2026-12-22 by the software factory, job `1235d6d8-8fa8-4c9b-83e5-7ec3d943b2f3`.

## Context

make-screenshots.mjs uses the repository's Playwright, which wanted headless shell 1260 while the workspace has 1259 in /opt/pw-browsers.

## Decision

Make a folder under /tmp with links named for the wanted version that point to the installed one, and pass it as PLAYWRIGHT_BROWSERS_PATH. Build with APP_VARIANT=production and give the script that folder.

## Consequences

Unchanged pictures still came out the same byte for byte. Do not download a browser or change the Playwright version for this.
