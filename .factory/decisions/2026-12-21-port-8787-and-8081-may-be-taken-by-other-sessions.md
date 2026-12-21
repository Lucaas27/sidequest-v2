# Port 8787 and 8081 may be taken by other sessions

Recorded 2026-12-21 by the software factory, job `017784ed-9462-48ae-a8e5-005e3aa5211b`.

## Context

Another workspace on the same machine had wrangler on 8787 and Expo on 8081.

## Decision

For proofs, pick your own ports (for example API 8797 with --inspector-port 9337, Expo 8091) and write logs under $TMPDIR, since some /tmp files are not writable.

## Consequences

Never stop a server you did not start; check /proc/*/cmdline as ps and pgrep are missing.
