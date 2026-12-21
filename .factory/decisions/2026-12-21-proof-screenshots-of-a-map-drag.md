# Proof screenshots of a map drag

Recorded 2026-12-21 by the software factory, job `a490a913-d7ef-4424-9692-963ada2b42f5`.

## Context

after-map.png needs the map dragged to another town and Search this area pressed against the real server.

## Decision

With Playwright on the Expo web app at 390x844, set phone state day 'weekend' in localStorage, then do mouse down/move/up drags on the map (200 points per km; Bradford is 8 drags of 367 points right and 11 up from Leeds). Wait until the page text has neither 'Search this area' nor 'Searching' — a real area ask takes 20 to 40 seconds because of the Viator calls. To prove a failed search, page.route aborts only /listings asks whose url lacks km=25.

## Consequences

Log the /listings responses in the script; a search a little off a town's centre can honestly come back empty.
