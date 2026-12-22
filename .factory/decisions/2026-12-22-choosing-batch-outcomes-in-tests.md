# Choosing batch outcomes in tests

Recorded 2026-12-22 by the software factory, job `729b60b2-0061-4292-9736-4d4287881ba7`.

## Context

Tests of the weekly send need each outcome of sendMany.

## Decision

createFakeMailer() has manyResult, which sendMany answers until it is changed (default: all sent), batches, which holds every call with its key, and sent, which gets only the emails that went out.

## Consequences

Set mailer.manyResult in the test instead of writing another fake. For an unknown outcome nothing is added to sent.
