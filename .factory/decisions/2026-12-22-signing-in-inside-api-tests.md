# Signing in inside API tests

Recorded 2026-12-22 by the software factory, job `574c45b2-97ae-4ae4-9ca2-137f87ccb315`.

## Context

The account and weekly email tests both need a person with a real session.

## Decision

apps/api/test/signed-in.ts exports signedIn(email), which signs in with a real emailed code through the fake mailer and returns {app, ask, call, cookie}. It also exports base and on (the test settings with sign-in on).

## Consequences

Use it in every API test that needs a session. Do not copy it into a test file.
