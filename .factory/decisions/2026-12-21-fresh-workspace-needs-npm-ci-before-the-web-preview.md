# Fresh workspace needs npm ci before the web preview

Recorded 2026-12-21 by the software factory, job `7a885c80-8750-40de-8850-8590ee493eed`.

## Context

npx expo start failed in a new workspace with 'module expo is not installed', because node_modules was missing.

## Decision

Run npm ci at the repository root before starting the Expo web server. The first page load after starting Metro can take over 30 seconds, so give Playwright's page.goto a timeout of a few minutes and wait for a visible element rather than networkidle.

## Consequences

Screenshot scripts should wait for the element they need (for example a button by role and name, locator('visible=true')) before taking the shot.
