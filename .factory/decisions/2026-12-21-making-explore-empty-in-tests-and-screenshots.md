# Making Explore empty in tests and screenshots

Recorded 2026-12-21 by the software factory, job `d5c4bf26-944a-4b20-b061-21f5265f0e44`.

## Context

Several filter picks that sound narrow still match a sample listing tonight in Leeds (Free alone, or Free plus Food & drink within 2 km).

## Decision

To get an empty Explore on the sample Friday, keep the phone state with filters time 'wholeDay' and budget 'free'. The empty heading then reads 'Nothing free tonight'. On the web, put the state in localStorage under 'sidequest.phoneState.v1' before opening '/'; missing fields are filled from the defaults.

## Consequences

Screen tests in apps/mobile use fake timers, so a setTimeout sleep in a test hangs; wait with findBy... instead.
