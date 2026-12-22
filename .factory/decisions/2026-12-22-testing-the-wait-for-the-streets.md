# Testing the wait for the streets

Recorded 2026-12-22 by the software factory, job `7caceab7-9a5e-4659-b566-4d30ab1644dd`.

## Context

Every Jest test gets a stand-in map where streets have arrived. renderRouter already turns on fake timers.

## Decision

Set mapStreets.arrived = false (src/test/maplibre.fake.tsx) before opening the Map, and move time with act and jest.advanceTimersByTimeAsync. mapStreets.asked lists the questions, and mapStreets.answer lets a test answer late or with an error. jest.setup.ts resets it.

## Consequences

Opening the Map already uses some of the 10 seconds. For an exact count, stand in for AppState.addEventListener and send active, which starts the clock from zero.
