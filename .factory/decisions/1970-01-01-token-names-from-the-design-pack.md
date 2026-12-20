# Token names from the design pack

Recorded 1970-01-01 by the software factory, job `e4317ce4-39a8-4ba4-a0df-288f51c39b8a`.

## Context

packages/ui/src/tokens.ts is generated from design/tokens.json.

## Decision

@app/ui exports colors (light), darkColors, brandColors, space (keys 1 to 7, so space[4] is 16), radius (card, thumb, pill), fontSize (xs to heroWide), lineHeight, borderWidth, touchTarget and breakpoint. themeFor(scheme) returns the colour set and fonts holds heading and body families per platform (ios, android, web). The old names spacing, colors.surface and radius.md no longer exist.

## Consequences

Use colors.card for cards and colors.quiet for quiet panels. A test fails if src/tokens.ts is not regenerated after design/tokens.json changes: run npm run build:tokens -w @app/ui.
