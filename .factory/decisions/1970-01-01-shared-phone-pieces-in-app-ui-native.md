# Shared phone pieces in @app/ui/native

Recorded 1970-01-01 by the software factory, job `a5d75412-5b63-480d-b61e-9ab4309045d6`.

## Context

Every phone screen needs the same cards, chips, buttons, labels, icons and logo, and the website must not pull in React Native.

## Decision

packages/ui/src/native holds useTheme, useScheme, SchemeProvider, Heading, Body, ListingCard, CompactCard (232 wide), Chip, PrimaryButton, LabelBadge, Icon (lucide-react-native, 1.8 stroke) and Logo/LoopMark. Import them from '@app/ui/native'; the root '@app/ui' stays free of React Native. ListingCard takes display strings (when, price, distance) and labels as {text, tone?: 'free'}; work those strings out in logic files.

## Consequences

Feature screens build from these pieces instead of styling their own. Render tests for them live in apps/mobile (src/ui-pieces.test.tsx) because packages/ui has no React Native test setup.
