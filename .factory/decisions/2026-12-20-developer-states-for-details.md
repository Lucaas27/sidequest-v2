# Developer states for Details

Recorded 2026-12-20 by the software factory, job `334becf4-bf60-41ab-943c-95559c3573ae`.

## Context

Details has empty, loading and error mockups.

## Decision

/listing/<id>?state=loading or ?state=error forces those states, but only when devEnabled() is true. The empty state is any unknown id (the developer screen uses 'dev-gone-listing'). 'Try again' clears the forced state.

## Consequences

Other screens can force their states the same way with a ?state= parameter checked through devEnabled().
