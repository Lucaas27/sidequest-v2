# Deleting an account without the app

Recorded 2026-12-22 by the software factory, job `0f1beed2-3f3a-4707-bc12-2154d4c4ccb7`.

## Context

Google Play asks for a web address where people can ask for deletion.

## Decision

The address is /support#delete-account on the API. People write from their account's email address, and the page promises an answer within one month. Without SUPPORT_EMAIL it says the address will be there soon.

## Consequences

Keep the id. Never send people back to the app for contact details, because the app's Help row opens this page. There is no tool for such a request yet: delete the row in user by hand and the rest goes with it.
