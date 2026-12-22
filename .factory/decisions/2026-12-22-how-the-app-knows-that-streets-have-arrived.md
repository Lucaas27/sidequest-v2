# How the app knows that streets have arrived

Recorded 2026-12-22 by the software factory, job `7caceab7-9a5e-4659-b566-4d30ab1644dd`.

## Context

The phone library has no event for a tile that arrived or failed. The web library (maplibre-gl 6.23) marks a tile that answered 404 as loaded, not errored, but leaves it without latestFeatureIndex. A refused or failed request sends only an error event.

## Decision

StreetMap calls onStreets once per mounted map. Phones ask queryRenderedFeatures once a second with streetLayerIds(style) until something comes back. The web waits for a sourcedata event whose tile.state is loaded and which has latestFeatureIndex. onCannotDraw is for a browser without WebGL.

## Consequences

Do not use the fully rendered events, or tile.state alone, as proof of streets. After an upgrade of maplibre-gl, check again in a browser with every tile answering 404: the message must still come after 10 seconds.
