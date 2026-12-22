# Trying the phone app in a browser from a built folder

Recorded 2026-12-22 by the software factory, job `aac84a51-6ca7-44a2-b0ec-8c15125ba12d`.

## Context

expo export --dev gives a web build that stops with 'Requiring unknown module'.

## Decision

Use APP_VARIANT=staging npx expo export --platform web --no-minify, which keeps the developer states. For signed-in screens replace ExpoSecureStore.default in the __common bundle with a stand-in object set by the browser script.

## Consequences

Stopping the npx process does not stop wrangler dev; stop its child processes too.
