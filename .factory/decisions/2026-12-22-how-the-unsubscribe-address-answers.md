# How the unsubscribe address answers

Recorded 2026-12-22 by the software factory, job `9e249ab3-2e1c-4456-bb1d-fc03c973abbd`.

## Context

Job 2 of the weekly email built /weekly-email/unsubscribe in apps/api/src/features/weekly-email/unsubscribe.route.ts.

## Decision

Build the link with unsubscribeUrl(apiOrigin, token) from packages/shared/src/weekly-email.ts, using the row's apiOrigin. POST reads the token from the address only and ignores the body. Known, unknown and already-off tokens all get the same 200 page; a missing token gets 400. changedAt is written only when the email was on, so a repeat POST keeps the first time.

## Consequences

Use the same address for the visible link and the List-Unsubscribe header, and send List-Unsubscribe-Post: List-Unsubscribe=One-Click with it. A 200 does not prove the token was real; read the weekly_email row in tests.
