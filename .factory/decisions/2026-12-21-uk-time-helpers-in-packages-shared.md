# UK time helpers in packages/shared

Recorded 2026-12-21 by the software factory, job `69ac763a-dc0f-4914-a14c-0fe37c743a0f`.

## Context

Skiddle and Viator times must carry the Europe/London offset, and Skiddle writes +00:00 on every time even in summer.

## Decision

packages/shared/src/uk-time.logic.ts has ukDateTimeFromWallClock(text), which reads 'YYYY-MM-DDTHH:MM[:SS]' as UK clock time, ignores any offset on the text and adds +00:00 or +01:00, and toUkDateTime(date), which writes a moment as UK time. Both use Intl with Europe/London, which works in the Workers test runner.

## Consequences

The Viator conversion and createApp should use these instead of their own offset maths. Pass toUkDateTime(new Date()) style values wherever a UkDateTime 'now' is needed.
