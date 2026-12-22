# Checking the listing with Expo's own rules

Recorded 2026-12-22 by the software factory, job `64ed4392-de8f-4a63-8ab4-7f7da66ef09b`.

## Context

The allowed values are in node_modules/eas-cli/schema/metadata-0.json, and the committed file lacks fields that the schema needs.

## Decision

Copy eas.json and store.config.json to a folder under /tmp with a small package.json and app.json, add a stand-in privacyPolicyUrl and review contact, and run eas metadata:lint --json --profile production there. It needs no sign-in; [] means valid.

## Consequences

Run it after changing store.config.json. Never add the stand-in values to the repository.
