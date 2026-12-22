# App link scheme on the website

Recorded 2026-12-22 by the software factory, job `d49d1833-710a-4c48-9089-0936f2e0d146`.

## Context

The website needs the app's scheme to build the Open in the app button.

## Decision

appScheme is in apps/web/src/store-links.ts and must equal the slug in apps/mobile/app.config.ts.

## Consequences

Change both together if the scheme ever changes.
