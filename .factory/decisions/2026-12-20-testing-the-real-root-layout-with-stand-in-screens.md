# Testing the real root layout with stand-in screens

Recorded 2026-12-20 by the software factory, job `bc88bba7-990c-41aa-bb43-7c0c1c8a91fb`.

## Context

A test needed the real app/_layout.tsx around a small probe screen.

## Decision

Pass renderRouter a route map with the real RootLayout as _layout and the same route names as app/ ('(tabs)/index', 'listing/[id]', 'quiz'); missing names print 'No route named' warnings.

## Consequences

When a route is added to the root Stack, add its name to the map in apps/mobile/src/store/phone-state.test.tsx.
