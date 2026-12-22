# Weekly email in phone tests and developer states

Recorded 2026-12-22 by the software factory, job `aac84a51-6ca7-44a2-b0ec-8c15125ba12d`.

## Context

Later jobs need to act as someone who has the email on or has unsubscribed.

## Decision

server() in sign-in-server.fake.ts returns weekly, a map of each address's choice; change it to act as the unsubscribe link. Developer states are /profile?account=signed-in&weeklyEmail=on|off|failed, from weeklyEmailPreviews in profile.logic.ts.

## Consequences

Calls to other /account addresses can reuse askAccount(path, method, body) in auth.ts.
