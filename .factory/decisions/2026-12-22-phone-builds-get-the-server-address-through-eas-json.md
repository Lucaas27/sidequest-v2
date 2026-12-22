# Phone builds get the server address through eas.json

Recorded 2026-12-22 by the software factory, job `6f455d04-abe2-4dd3-a34d-91670d76bf3e`.

## Context

EAS builds on its own servers and does not see the workflow's settings, so a fresh build without the address shows sample listings.

## Decision

Both workflows run scripts/build-env.mjs <profile> from the repository root before eas-cli build. It reads EXPO_PUBLIC_API_URL, APP_VERSION and EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID from the step's env, checks them and writes them into build.<profile>.env of eas.json in the throwaway checkout. Production stops without the address or version; staging only warns without the address.

## Consequences

A new EXPO_PUBLIC_ value must be added to the update step, the build step and the list in build-env.mjs, which copies nothing else. Never commit the filled-in eas.json.
