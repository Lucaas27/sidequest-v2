# Details judges a linked pick by its own town ask

Recorded 2026-12-22 by the software factory, job `550f2a31-8666-4f4c-9755-a73b5e6841c7`.

## Context

A link can name a town the phone has not loaded.

## Decision

useTownAsk in use-details.ts asks once through useListings().askArea (listings and sources, null with sample data) and keys the answer by listing, town and attempt. detailsStatus in details.logic.ts picks the page. The source of a missing listing is read from the start of its id ('skiddle-', 'viator-').

## Consequences

Keep server listing ids starting with their source name and a dash. searchArea stays for the map; use askArea when you need to know whether a source failed.
