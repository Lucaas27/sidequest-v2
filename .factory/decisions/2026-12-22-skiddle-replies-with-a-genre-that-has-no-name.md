# Skiddle replies with a genre that has no name

Recorded 2026-12-22 by the software factory, job `3b7187a8-7a15-4ae8-a3ec-66a14f597e95`.

## Context

On 2026-12-21 Skiddle's reply for Manchester, Birmingham, Bristol and Edinburgh had results[n].genres[0].name null.

## Decision

Not fixed in job 6. The Skiddle check rejects the whole reply, so those town pages answer 503 and their front page tiles show no number.

## Consequences

A follow-up job should let the Skiddle schema in packages/shared accept a null genre name and skip that genre, with a test using a recorded reply.
