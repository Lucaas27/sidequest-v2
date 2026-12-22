# Profile screen tests can time out on a busy machine

Recorded 2026-12-22 by the software factory, job `a3528ca7-f27d-4a5e-80ad-70816d4e4262`.

## Context

The developer screen and layout tests in profile.screen.test.tsx run close to the 5 second limit. 'the developer screen opens each state of the sheet' was stopped by the limit even when run alone on a 2-processor workspace, with main's phone code as well; with more time it passed in about 10 seconds.

## Decision

Rerun with npx jest src/features/profile/profile.screen.test.tsx -t "developer screen opens|shows the panel" --reporters=default from apps/mobile. If it still times out, add --testTimeout=20000 on the command line to see whether only time is the problem, and compare with main.

## Consequences

Do not raise or remove the limit in the repository to hide it, and do not add more states to that one test. Report a timeout that stays.
