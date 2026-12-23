# Serving the web build for map pictures

Recorded 2026-12-23 by the software factory, job `9f4068d3-7ed7-4955-814b-a510179b0d32`.

## Context

With a small home-made web server, the map opened without streets, because maplibre-gl-worker.mjs was sent without a file type.

## Decision

Serve .mjs files as text/javascript. The console then no longer says Worker failed to load.

## Consequences

If a picture has pins but no streets, check this first, before the network.
