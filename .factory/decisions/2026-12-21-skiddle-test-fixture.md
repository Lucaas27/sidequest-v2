# Skiddle test fixture

Recorded 2026-12-21 by the software factory, job `69ac763a-dc0f-4914-a14c-0fe37c743a0f`.

## Context

Tests need recorded Skiddle replies and the Workers test pool imports JSON fine.

## Decision

apps/api/src/features/listings/skiddle.fixture.json is a real events search reply recorded on 2026-12-21 (8 events, venue phone numbers removed). Tests import it, parse it with SkiddleSearchReply and change single fields with object spread for edge cases. console.log inside the Workers vitest pool does not show in the output.

## Consequences

Recorded event dates are in late 2026 and 2027; tests pass a fixed now, so they do not depend on the real clock.
