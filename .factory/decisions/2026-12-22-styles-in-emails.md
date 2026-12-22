# Styles in emails

Recorded 2026-12-22 by the software factory, job `7ffd7a3d-496a-4786-b784-c9ff51e055b8`.

## Context

Mail apps drop style sheets and some drop a style that holds an encoded double quote.

## Decision

Emails use inline styles built from the light tokens in @app/ui, which apps/api now depends on. Font names use single quotes. Pictures have an empty alt and a height limit, so a blocked picture leaves no gap.

## Consequences

Import tokens from @app/ui in the API and never from @app/ui/native. To see an email, run the function with node from a script outside the repository, write the html to a folder and take a screenshot.
