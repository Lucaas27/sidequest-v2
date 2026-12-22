# How sendMany asks Resend to skip bad emails

Recorded 2026-12-22 by the software factory, job `729b60b2-0061-4292-9736-4d4287881ba7`.

## Context

Resend's API pages do not mention permissive batch validation. Its official Node and Go SDKs do.

## Decision

The batch call sends the header x-batch-validation: permissive. The 2xx reply then has errors: [{index, message}], read with ResendBatchReply in packages/shared/src/resend.ts. The message is dropped because it can hold an address.

## Consequences

Without the header one bad email makes Resend refuse the whole batch. Never log or return the message.
