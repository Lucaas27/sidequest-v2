# Look of the API's privacy and help pages

Recorded 2026-12-22 by the software factory, job `0f1beed2-3f3a-4707-bc12-2154d4c4ccb7`.

## Context

Both pages needed the app's colours and fonts in light and dark.

## Decision

apps/api/src/features/pages/page.ts has page() and section(heading, body, id). It takes colours, fonts and sizes from @app/ui. Sizes are in rem so they follow the reader's text size.

## Consequences

Build other public pages of the API with these. Keep headings as a plain <h2> with the id on the section, because the tests split the page on <h2>.
