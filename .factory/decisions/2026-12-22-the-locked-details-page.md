# The locked details page

Recorded 2026-12-22 by the software factory, job `4d5ecf50-0443-42a3-b42c-cfbc93b05d88`.

## Context

The daily limit shows a details page with no mockup.

## Decision

useDetails gives status 'locked' when canOpen says no, and 'loading' until the phone's kept choices are read, so nothing is counted too early. Only status 'full' is recorded in openedToday, including pages opened while signed in or saved. ?state=locked shows it when devEnabled(). The limit also applies when account status is 'off'.

## Consequences

Where sign-in is off, Join free leads to 'Accounts are coming soon'. Changing that means passing the account status into the rule.
