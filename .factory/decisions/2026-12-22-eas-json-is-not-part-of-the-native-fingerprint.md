# eas.json is not part of the native fingerprint

Recorded 2026-12-22 by the software factory, job `6f455d04-abe2-4dd3-a34d-91670d76bf3e`.

## Context

@expo/fingerprint can hash eas.json, but its default settings skip it. The app's runtime version uses the same hash, so a change there would also stop updates reaching a build.

## Decision

Keep the default settings. scripts/fingerprint.test.mjs checks that filling in eas.json leaves the hash the same.

## Consequences

Do not add a fingerprint.config.js that hashes eas.json. If that test fails after an Expo upgrade, fix it before releasing.
