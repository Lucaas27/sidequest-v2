# Forcing light or dark for a preview

Recorded 1970-01-01 by the software factory, job `a5d75412-5b63-480d-b61e-9ab4309045d6`.

## Context

The developer screen needs to show pieces in both themes, and tests need dark mode without a phone.

## Decision

Wrap pieces in <SchemeProvider scheme='dark'|'light'|null>; null follows the phone. useTheme() reads that first, then useColorScheme().

## Consequences

Tests for dark mode render inside SchemeProvider scheme='dark'. Never hard-code a scheme in a real screen.
