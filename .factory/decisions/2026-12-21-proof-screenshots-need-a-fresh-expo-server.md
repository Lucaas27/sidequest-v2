# Proof screenshots need a fresh Expo server

Recorded 2026-12-21 by the software factory, job `20ba3696-ba54-4a01-ba76-2c7f645980db`.

## Context

An Expo web server started with CI=1 does not watch files, so after editing code it kept serving the old bundle and the 'after' screenshots showed old code.

## Decision

After changing code, stop your Expo server and start it again with --clear before taking after-<screen>.png. To be sure, fetch the entry.bundle URL from the page's script tag and check it contains a name from your change.

## Consequences

Identical before and after screenshots only prove something when the bundle has been checked to include the new code.
