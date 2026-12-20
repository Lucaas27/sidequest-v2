# Website routes and developer page

Recorded 2026-12-20 by the software factory, job `f1aab6cc-9a61-4fc3-b3cc-16222c7d4a75`.

## Context

The template web home feature was removed.

## Decision

apps/web has one feature, landing. Every address shows the front page except /dev outside production. The dev page shows the front page with listingsForState empty, few and many, plus 'in stores' with example store links, and never calls Apple. The bundle test looks for 'Fake listing' as the dev marker and 'Go off script.' in production.

## Consequences

New website pages are added to App.tsx and get their states on the dev page.
