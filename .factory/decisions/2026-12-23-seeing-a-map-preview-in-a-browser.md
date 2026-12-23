# Seeing a Map preview in a browser

Recorded 2026-12-23 by the software factory, job `9bd25bb1-f83b-409a-a8f1-6fb67baa1408`.

## Context

The Map can be checked in the web build with real streets.

## Decision

Run APP_VARIANT=staging npx expo export -p web in apps/mobile with an output folder under /tmp, serve it with index.html as the fallback, start Chromium with --use-angle=swiftshader and --enable-unsafe-swiftshader, and choose the state on /dev. Wait about 6 seconds for the streets.

## Consequences

The failed request to example.invalid is the sample data's missing photo and can be ignored.
