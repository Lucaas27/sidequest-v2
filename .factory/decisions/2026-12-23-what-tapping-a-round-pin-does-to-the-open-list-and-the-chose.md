# What tapping a round pin does to the open list and the chosen pin

Recorded 2026-12-23 by the software factory, job `dd15f043-4574-43e0-a553-876f3641e06b`.

## Context

A group can be tapped while another spot's list is open.

## Decision

tapGroup closes an open list when it zooms in, and replaces it when it opens one. selectedId is left alone. For an under mark all chosen ids are included, which can be the whole open spot. Zooming goes through stepTo with animate true, aimed at middleOfEdges of the members.

## Consequences

Tapping always leads somewhere: either the map goes in by at least 1, or a list opens. Keep both when changing it.
