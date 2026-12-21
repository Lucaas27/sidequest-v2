# Testing Details and links that leave the app

Recorded 2026-12-20 by the software factory, job `334becf4-bf60-41ab-943c-95559c3573ae`.

## Context

Book opens the provider's page.

## Decision

Screen tests open routes with renderRouter('./app', { initialUrl: '/listing/<id>' }) and spy on Linking.openURL from react-native with jest.spyOn(...).mockResolvedValue(undefined). On the web, Playwright sees openURL as a new page (context.waitForEvent('page')). On a shared machine without ps or pgrep, stop the Expo server by matching its node command line in /proc.

## Consequences

Never call Linking.openURL from a screen file; it belongs in the feature's use-*.ts hook.
