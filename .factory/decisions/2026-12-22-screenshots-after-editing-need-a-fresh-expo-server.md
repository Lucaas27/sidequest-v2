# Screenshots after editing need a fresh expo server

Recorded 2026-12-22 by the software factory, job `321016e5-ace6-4dac-8314-cbba45b85bf5`.

## Context

npx expo start with CI=1 does not watch files, so screenshots after an edit showed the old app.

## Decision

Stop the server and its child processes and start it again before the after screenshots.

## Consequences

Killing only the npx process leaves the port in use; stop its children too. pgrep is not installed.
