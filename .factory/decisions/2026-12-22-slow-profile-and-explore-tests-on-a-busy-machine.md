# Slow Profile and Explore tests on a busy machine

Recorded 2026-12-22 by the software factory, job `574c45b2-97ae-4ae4-9ca2-137f87ccb315`.

## Context

Another job can share this machine's two cores. Profile and Explore tests then hit the 5 second limit, and different tests fail each time.

## Decision

Look at /proc/loadavg and for other jobs' jest or vitest processes, wait for them to end, then run the failing file alone. Quiet, the Profile file takes about 24 seconds.

## Consequences

Do not raise the limit, and never stop another job's processes. Do not run two jest shards at once here.
