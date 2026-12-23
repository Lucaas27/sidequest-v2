# What zoomToSeparate expects of the camera

Recorded 2026-12-23 by the software factory, job `05ab4b18-f63f-4660-b45b-bf9c8f70debd`.

## Context

It returns only a zoom, never a place.

## Decision

The fit assumes the camera puts the middle of the members' outer edges (halfway between the lowest and highest lat and lng) in the middle of the uncovered part, for example with cameraForView. It is not the average that a round pin stands on.

## Consequences

Centring on the round pin instead can push a far member off the screen. Members are measured as unchosen pills.
