# VoiceOver and markers on the iPhone map

Recorded 2026-12-23 by the software factory, job `5d1a907c-682d-4a81-9c21-2e0ab114fe0d`.

## Context

MapLibre's iPhone code (MLNAnnotationView) says that every marker is a screen reader element with the annotation's title as its name. The React Native library passes accessibility settings to another view, so they do not reach it. This was read in the code and not tried on a phone.

## Decision

The circle hides its own picture, which is all the app can do with a Marker. A check on a real iPhone was asked for.

## Consequences

If VoiceOver stops on the circle or reads pins without names, look here first. Hiding things inside the node will not help.
