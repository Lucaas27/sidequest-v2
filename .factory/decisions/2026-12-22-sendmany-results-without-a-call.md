# sendMany results without a call

Recorded 2026-12-22 by the software factory, job `729b60b2-0061-4292-9736-4d4287881ba7`.

## Context

Some answers are known before Resend is called.

## Decision

refused has status number or null; null means no call was made: more than 100 messages, or no mailer set up. An empty list answers sent with no refused positions and makes no call.

## Consequences

Callers must split into batches of at most 100 themselves, and handle a null status.
