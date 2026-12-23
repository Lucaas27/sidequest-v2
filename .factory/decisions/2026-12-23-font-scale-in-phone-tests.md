# Font scale in phone tests

Recorded 2026-12-23 by the software factory, job `9bd25bb1-f83b-409a-a8f1-6fb67baa1408`.

## Context

Jest's stand-in window has a font scale of 2, so sizes from roundPinSize are larger than on a normal phone.

## Decision

Test exact round pin sizes with a one digit label, which stays at 44.

## Consequences

A two digit pin is about 48 in tests and 44 on a normal phone.
