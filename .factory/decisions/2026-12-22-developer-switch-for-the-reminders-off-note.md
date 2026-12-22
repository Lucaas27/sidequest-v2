# Developer switch for the reminders-off note

Recorded 2026-12-22 by the software factory, job `03d6fe2f-d289-4140-ba25-340aa5c12d9c`.

## Context

Web never has reminders, so the refused-notifications note cannot be seen there otherwise.

## Decision

Saved and Profile show the note with ?reminders=off when devEnabled(). The developer screen has 'Saved: reminders off' and 'Profile: reminders off'. Screenshots of it come from npx expo start --web (dev mode); factory-screenshot needs the server warmed up first, and a plain expo export has devEnabled() false.

## Consequences

npx expo export --dev for web fails with 'Requiring unknown module'; use the dev server instead.
