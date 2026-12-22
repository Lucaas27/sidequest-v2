# expo-notifications is stood in for in every mobile test

Recorded 2026-12-22 by the software factory, job `03d6fe2f-d289-4140-ba25-340aa5c12d9c`.

## Context

The real expo-notifications module warns on import and fails in jest, and the root layout now uses it on every screen.

## Decision

apps/mobile/jest.setup.ts (setupFilesAfterEnv) mocks expo-notifications with notificationsModule from apps/mobile/src/test/notifications.fake.ts and resets it before each test. Tests import { phone } from that file to set phone.permission ('granted' | 'denied' | 'undetermined'), phone.answer (what the person taps when asked), read phone.asked and phone.waiting() (reminders as {id, at, title, body}) and call phone.tap(identifier).

## Consequences

When app code calls a new expo-notifications function, add it to the fake or the test fails. Do not jest.mock expo-notifications again in a test file.
