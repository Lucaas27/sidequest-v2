# Round pins on the street map

Recorded 2026-12-23 by the software factory, job `9bd25bb1-f83b-409a-a8f1-6fb67baa1408`.

## Context

The web marker keeps the anchor it was made with, and RoundPin is used only for the open spot so far.

## Decision

The open spot's marker id is spot: followed by its member ids, with anchor center. It is made in markers in map.screen.tsx, last and on top. RoundPin has no tap of its own and is an image for screen readers, since its list is already open.

## Consequences

The job that draws all groups must give RoundPin an onPress and the button role for pins that can be tapped, and use ids that change with the anchor.
