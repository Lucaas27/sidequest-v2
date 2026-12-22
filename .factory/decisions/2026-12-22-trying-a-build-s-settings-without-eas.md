# Trying a build's settings without EAS

Recorded 2026-12-22 by the software factory, job `6f455d04-abe2-4dd3-a34d-91670d76bf3e`.

## Context

A real store build cannot be made in the workspace.

## Decision

Fill in a copy of eas.json with build-env.mjs, then run expo export --platform web with env -i and only that profile's env. Run the API with wrangler dev --local-protocol https, because build-env.mjs refuses http addresses, and open the page with ignoreHTTPSErrors.

## Consequences

Opening it with empty storage shows what a first install sees.
