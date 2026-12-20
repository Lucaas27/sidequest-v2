# Fake listings for the developer screen

Recorded 1970-01-01 by the software factory, job `88c0a966-d9e3-4687-af6e-80817a702c7a`.

## Context

Jump-to-state needs empty, few and many listings.

## Decision

@app/shared/dev exports fakeListings(count) and listingsForState('empty'|'few'|'many') giving 0, 3 and 50 valid, stable listings around central Leeds. fakeItems and itemsForState stay until the template home screens are removed.

## Consequences

New list screens use listingsForState for their dev states, never for real data.
