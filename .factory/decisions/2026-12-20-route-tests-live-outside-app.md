# Route tests live outside app/

Recorded 2026-12-20 by the software factory, job `3c53e662-1357-4f17-9df8-b600e68415e9`.

## Context

Every file inside apps/mobile/app becomes a screen, including test files.

## Decision

Navigation tests live in apps/mobile/src/navigation and call renderRouter('./app') from expo-router/testing-library (Jest runs from apps/mobile). Tabs are found by their label 'Explore, tab' and headings by role 'header'. Light or dark is set by mocking react-native/Libraries/Utilities/useColorScheme.

## Consequences

Never put *.test.tsx files in apps/mobile/app.
