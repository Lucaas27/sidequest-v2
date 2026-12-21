# Developer previews of a screen's states

Recorded 2026-12-20 by the software factory, job `2a2fec10-7935-4f97-863a-a3566834776f`.

## Context

The developer screen must open Explore empty, loading, error and with fake listings, but the fake data generators must never ship in production.

## Decision

apps/mobile/src/dev/screen-preview.ts holds a tiny switch: setScreenPreview({name, kind: 'listings', listings} | {kind: 'loading'} | {kind: 'error'} | null) and useScreenPreview(), which returns null unless devEnabled(). Only dev.screen.tsx (left out of production) imports @app/shared/dev and fills the switch, then opens the screen. The screen shows a 'Developer preview: <name>' strip while a preview is on; 'Explore: real data' on the developer screen turns it off.

## Consequences

Other screens (Saved, Map) can add their states the same way: read useScreenPreview() in their use-*.ts hook, and add buttons on the developer screen. Tests that turn a preview on must turn it off afterwards, because the switch lives for the whole test file.
