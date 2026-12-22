# Tap areas of the map credit links

Recorded 2026-12-22 by the software factory, job `1235d6d8-8fa8-4c9b-83e5-7ec3d943b2f3`.

## Context

Only 4 points separate the credit from the buttons and the card, so a 44 point tap area would overlap them.

## Decision

Each link has a hitSlop of 4 on every side (32 tall), and the links and wrapped rows are at least 8 apart. The supplier names and addresses are mapCredits in map.logic.ts.

## Consequences

If the gap changes, change the slop and the row gap with it, through creditGap. If the map's supplier changes, change mapCredits and the privacy page together.
