# Checking native settings with Expo prebuild

Recorded 2026-12-22 by the software factory, job `908d79c1-15cc-4d4c-83c6-b2c1d1a74c35`.

## Context

Prebuild writes an android folder, which must not land in the repository.

## Decision

Unpack git archive HEAD into a folder under /tmp, link node_modules to the workspace's, copy in the changed files, and run npx expo prebuild --platform android --no-install there with CI=1.

## Consequences

It takes under a minute. Look in android/app/src/main/res and AndroidManifest.xml for the result.
