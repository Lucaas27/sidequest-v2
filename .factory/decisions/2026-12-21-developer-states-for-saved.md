# Developer states for Saved

Recorded 2026-12-21 by the software factory, job `bd2363de-98dc-4392-b5ff-3f173492c3d0`.

## Context

Saved has full, empty, loading and error mockups.

## Decision

/saved?state=full|empty|loading|error forces a state, but only when devEnabled() is true. 'full' shows the five saved listings from design/saved.html (mockupSavedIds in use-saved.ts) whatever is kept on the phone, and 'empty' acts as if nothing is saved. 'Try again' clears the forced state. The developer screen has 'Saved: <state>' buttons.

## Consequences

Playwright screenshots of Saved can open /saved?state=full without saving anything first. On the web, the hidden Explore tab keeps the same listing titles in the page, so click the visible one (locator('visible=true')).
