# Trying the phone's sign-in against a local API

Recorded 2026-12-22 by the software factory, job `cd240a31-277f-484d-938b-3f50942e91b4`.

## Context

Tests use a stand-in server; a proof should use the real one.

## Decision

Run wrangler dev in apps/api with --var AUTH_ENABLED:true and a throwaway BETTER_AUTH_SECRET, then a throwaway jest test that sets globalThis.fetch = require('node:vm').runInThisContext('fetch') (jest's own fetch never reaches the network) and reads the code from the local verification table.

## Consequences

The web version of the app cannot be used for this: /sign-in/options sends no CORS header, so in a browser accounts stay 'off'. Delete the throwaway test before committing.
