# What Expo's updates send

Recorded 2026-12-22 by the software factory, job `6b4a7eed-17cd-4157-8135-5f56facceb6f`.

## Context

docs.expo.dev/eas-update/store-privacy-declarations lists it: a random number per copy of the app, internet address, failed update ids and the text of an error that stops the app from starting.

## Decision

It is declared as Device ID and Crash Data (Apple), and Device or other IDs and Crash logs (Google), required for everyone.

## Consequences

Read that page again when expo-updates is upgraded or expo-observe is added.
