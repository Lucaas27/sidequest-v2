# The hanging pin when several sidequests are chosen

Recorded 2026-12-23 by the software factory, job `05ab4b18-f63f-4660-b45b-bf9c8f70debd`.

## Context

An under mark from groupPins has the chosen mark's lat and lng, and its top middle goes there. A chosen pill ends at that point, but a chosen round pin is centred on it.

## Decision

groupPins follows the brief: the position is the chosen mark's spot in both cases.

## Consequences

Under a chosen round pin, the hanging pin's upper half, and half its number, would be covered. The job that draws it should move it down by half of roundPinSize in that case, and change hangUnder in groups.logic.ts to the same place.
