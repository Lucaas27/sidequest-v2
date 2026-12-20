# How listing times read

Recorded 1970-01-01 by the software factory, job `eea156fc-df0e-484b-92ae-914906a26ece`.

## Context

The Explore mockup at Friday 18:00 writes the ice rink (10:00 to 22:00) as 'Today, until 22:00' but the market (17:00 to 21:00) as 'Today, 17:00'.

## Decision

whenText uses UK calendar days (Intl, Europe/London). Weekly listings read 'Every Tuesday, 20:00'. A listing already on reads 'until' only if it runs 6 hours or more or began on an earlier day ('Today, until 22:00', 'Until tomorrow, 03:00', 'Until Sun 20 Dec, 17:00'); otherwise it keeps its start time. Undated listings give null. Day and month names come from fixed lists, not from Intl, so they read the same on every phone.

## Consequences

Walking time is 5 km an hour rounded up (1.2 km is 15 minutes, as on Details).
