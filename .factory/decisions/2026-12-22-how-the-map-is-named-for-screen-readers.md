# How the map is named for screen readers

Recorded 2026-12-22 by the software factory, job `afe6e4cd-e7ac-404b-b2bf-7ce5966630c3`.

## Context

A View around the map with a name would hide the pins from screen readers.

## Decision

The View with testID map sits under StreetMap with the name and move actions. On the web it is aria-hidden, because the map's canvas has the name and takes the arrow keys.

## Consequences

In Jest two elements carry the label, so find the map by testID map, not by its label.
