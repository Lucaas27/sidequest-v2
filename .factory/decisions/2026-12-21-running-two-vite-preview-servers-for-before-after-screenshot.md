# Running two vite preview servers for before/after screenshots

Recorded 2026-12-21 by the software factory, job `f35fe625-48e8-49be-9a31-52e600adcbe6`.

## Context

vite preview refuses to start a second preview for the same project.

## Decision

Copy each build to its own folder under $TMPDIR and start the second server with vite preview --bypass-lock --outDir <folder> --port <port>. Compare screenshots with a Playwright page drawing both PNGs to a canvas (PIL is not installed).

## Consequences

Stop only the preview servers you started, found through /proc/*/cmdline.
