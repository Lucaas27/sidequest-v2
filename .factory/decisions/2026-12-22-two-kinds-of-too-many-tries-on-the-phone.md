# Two kinds of too many tries on the phone

Recorded 2026-12-22 by the software factory, job `a3528ca7-f27d-4a5e-80ad-70816d4e4262`.

## Context

Better Auth answers 403 TOO_MANY_ATTEMPTS when one code has no tries left, and 429 when an address sent too many requests.

## Decision

AuthError has code_used_up for the first (get a new code) and too_many_tries for the second (wait).

## Consequences

Do not tell people to get a new code after a 429, because that is refused too.
