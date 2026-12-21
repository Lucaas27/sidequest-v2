# Fake data moods follow fakeMoods order

Recorded 2026-12-21 by the software factory, job `56572a2e-196d-4a2a-88b5-471c12edf5df`.

## Context

Fake listings take moods[i % fakeMoods.length], so adding a mood changes which mood each fake listing has.

## Decision

fakeMoods now has seven moods, ending with foodDrink. Tests must not depend on a given fake listing having a given mood.

## Consequences

When another mood is added, fake listings shift moods again; the developer screen previews still work.
