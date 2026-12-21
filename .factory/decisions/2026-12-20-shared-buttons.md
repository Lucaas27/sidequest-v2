# Shared buttons

Recorded 2026-12-20 by the software factory, job `334becf4-bf60-41ab-943c-95559c3573ae`.

## Context

Details needs a button with the icon after the words and a quieter outlined button.

## Decision

@app/ui/native PrimaryButton takes iconPosition 'start' or 'end' and sets accessibilityLabel to its label. SecondaryButton is the card-coloured pill with a 1 px line, 48 tall.

## Consequences

Use SecondaryButton for second actions such as 'Back to saved' instead of styling a button in a screen.
