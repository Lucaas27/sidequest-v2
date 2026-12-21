# Running the web e2e test locally

Recorded 2026-12-21 by the software factory, job `cfaed543-af64-40ea-8341-d8517437dc3d`.

## Context

The installed @playwright/test wants chromium build 1260, but /opt/pw-browsers only has 1259.

## Decision

Make a folder under $TMPDIR with symlinks to every /opt/pw-browsers entry plus chromium_headless_shell-1260 and chromium-1260 pointing at the 1259 folders, and run npx playwright test in apps/web with PLAYWRIGHT_BROWSERS_PATH set to it. Delete apps/web/test-results afterwards: it is not ignored by git and fails the formatter in npm run check.

## Consequences

Do not git add -A after an e2e run without checking for apps/web/test-results.
