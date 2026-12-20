# Text pieces and the raw text lint rule

Recorded 1970-01-01 by the software factory, job `a5d75412-5b63-480d-b61e-9ab4309045d6`.

## Context

Biome's noReactNativeRawText rule flags text inside Heading and Body.

## Decision

biome.json has an override for apps/mobile and packages/ui/src/native that lists Heading and Body as text components for that rule.

## Consequences

If a new text piece is added to @app/ui/native, add its name to that skip list.
