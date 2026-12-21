# InfoSheet in @app/ui/native

Recorded 2026-12-21 by the software factory, job `e8ab59da-5614-4d14-bfd8-e747c64060c5`.

## Context

Profile needed short sheets of plain words ('Accounts are coming soon', 'How Sidequest makes money').

## Decision

@app/ui/native exports InfoSheet({visible, title, lines, doneLabel='OK', onClose}). It uses the same sheet as TownSheet and FilterSheet (testID 'sheet', 'Close' button). Simple single-choice lists that are not filters, such as reminder hours, reuse FilterSheet with their own group key.

## Consequences

Use InfoSheet for any short explanation sheet rather than building a new modal in a screen.
