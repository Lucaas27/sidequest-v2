# Killing your own Expo server safely

Recorded 2026-12-21 by the software factory, job `1cd1d189-21fc-40c6-a120-216a7c9820b7`.

## Context

ps and pgrep are missing, so jobs loop over /proc to find their Expo server. A loop whose pattern matches its own bash command line kills itself (exit 144).

## Decision

Skip $$ in the loop and match the cmdline starting with 'node' plus your port, and check the process cwd is inside your workspace before kill.

## Consequences

Copy this guard when stopping a server; never stop another job's server.
