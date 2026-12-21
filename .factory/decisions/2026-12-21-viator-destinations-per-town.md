# Viator destinations per town

Recorded 2026-12-21 by the software factory, job `5b77df29-5ec9-4422-8515-ad0e6f01f41d`.

## Context

Viator searches by destination id, not by point.

## Decision

viatorDestinations in viator.logic.ts maps each ukTowns slug to a destination id from GET /destinations; towns with none borrow a close one (Bradford uses Leeds). Hull and Stoke-on-Trent have none, so Viator is 'ok' with nothing there and is not called.

## Consequences

When adding a town to ukTowns, add its Viator destination id too (look it up in GET /destinations).
