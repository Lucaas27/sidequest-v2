# Stand-in sign-in server for mobile tests

Recorded 2026-12-22 by the software factory, job `f9dd6b8d-5a81-4d9c-8582-1654e06eeaa7`.

## Context

The account store tests and the Profile tests need the same server answers.

## Decision

apps/mobile/src/test/sign-in-server.fake.ts exports server(options), offline() and allOn. The emailed code is always 123456.

## Consequences

Use it instead of writing another fetch stand-in. expo-router's testing library makes the app scheme 'yourscheme://', so a renderRouter test against a real local API must set the expo-origin header to sidequest-v2:// or it answers 403. A local API without RESEND_API_KEY also answers email false in /sign-in/options.
