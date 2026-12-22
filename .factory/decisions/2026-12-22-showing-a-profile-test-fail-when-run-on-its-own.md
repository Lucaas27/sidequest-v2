# Showing a Profile test fail when run on its own

Recorded 2026-12-22 by the software factory, job `dadb02c8-b24b-4982-b5dd-d10e563e7d8e`.

## Context

Running only the new delete tests with jest -t made the first one hit the 5 second limit, because the first test to run takes the slow start. That is not the failure being proved.

## Decision

Filter by the whole describe block (jest -t "signing in with Apple or Google") so an earlier test takes the slow start. Add --verbose --reporters=default to list each test by name in the saved output; --verbose alone printed only the totals here.

## Consequences

Read why a test failed before saving it as proof. To break account deletion on purpose, replace the fetch in deleteAccount in apps/mobile/src/auth/auth.ts with new Response("{}").
