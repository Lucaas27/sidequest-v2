# Google client id in the phone app

Recorded 2026-12-22 by the software factory, job `cba40a92-5c28-4a83-b64d-9d5c489d552b`.

## Context

Google names the client id in its token and the API accepts only GOOGLE_CLIENT_ID.

## Decision

The app reads EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID. staging.yml sets it on the eas update step from the GOOGLE_CLIENT_ID repository secret, so both sides have the same iOS-type id. Without it the Google button is hidden.

## Consequences

release.yml does not set it, because that file needs the owner's permission. The live app has no Google button until it does. A store build only has the id after its next update, as with the API address.
