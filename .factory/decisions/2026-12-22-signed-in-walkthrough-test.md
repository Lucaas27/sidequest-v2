# Signed-in walkthrough test

Recorded 2026-12-22 by the software factory, job `682abe05-ec16-4483-a826-60fd254e4047`.

## Context

The path of a signed-in person needed one test across tabs and two phones.

## Decision

apps/mobile/src/navigation/signed-in-walkthrough.test.tsx uses server() and answers /listings with sample data on top of it. A second phone is AsyncStorage.clear(), keychain.reset() and a new renderRouter while the same stand-in server stays.

## Consequences

Extend this test for new signed-in steps. walkthrough.test.tsx stays the path with no network.
