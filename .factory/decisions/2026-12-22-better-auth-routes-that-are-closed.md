# Better Auth routes that are closed

Recorded 2026-12-22 by the software factory, job `a3528ca7-f27d-4a5e-80ad-70816d4e4262`.

## Context

The password reset routes of the email code plugin send an email too, each with its own count.

## Decision

createAuth lists /email-otp/request-password-reset and /forget-password/email-otp in disabledPaths, so they answer 404.

## Consequences

When updating Better Auth or adding a plugin, check for new routes that send email and close or limit them.
