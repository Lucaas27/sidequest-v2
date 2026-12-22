# Profile screen tests can time out on a busy machine

Recorded 2026-12-22 by the software factory, job `64ed4392-de8f-4a63-8ab4-7f7da66ef09b`.

## Context

Three developer screen and layout tests in profile.screen.test.tsx take 2 to 5 seconds and passed the 5 second limit when other checks ran beside them.

## Decision

Rerun with npx jest src/features/profile/profile.screen.test.tsx -t "developer screen opens|shows the panel" --reporters=default from apps/mobile before treating it as a real failure.

## Consequences

Do not raise or remove the limit in the repository to hide it.
