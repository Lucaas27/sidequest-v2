# Picture of a preview without streets

Recorded 2026-12-23 by the software factory, job `363b126c-0535-4bd4-b10a-5ffac700a289`.

## Context

A developer preview ignores whether the real streets load, so blocking the map's address does not show the message.

## Decision

For a picture, add noMap to that preview in a copy of the web build under /tmp. In tests, set the preview with noMap: true.

## Consequences

Blocking tiles only works with real data.
