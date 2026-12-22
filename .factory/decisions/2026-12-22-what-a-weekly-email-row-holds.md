# What a weekly_email row holds

Recorded 2026-12-22 by the software factory, job `574c45b2-97ae-4ae4-9ca2-137f87ccb315`.

## Context

Later jobs read this table to send emails and to handle unsubscribe links.

## Decision

No row means off. on is 0 or 1. token is 64 lowercase hex characters, made at the first PUT and never changed or sent back by GET or PUT. A bad body or unknown town answers 400 bad_weekly_email. PUT needs a townSlug even when turning off.

## Consequences

Never put the token in a reply or a log. Changing the choice leaves sentWeek alone, so turning off and on again in one week does not cause a second email.
