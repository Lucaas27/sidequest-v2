# The emailed link opens app/sign-in.tsx, then Profile

Recorded 2026-12-22 by the software factory, job `321016e5-ace6-4dac-8314-cbba45b85bf5`.

## Context

Part 3 of 'Sign in with an emailed link on the phone' handled sidequest-v2://sign-in?email=&code=.

## Decision

app/sign-in.tsx shows SignInLinkScreen from features/profile. useSignInLink signs in, then calls router.dismissTo('/profile') with linkResult(link, error) as the address: link=signed_in | bad_link | an AuthError, plus email and code for an AuthError. Profile turns that into a sheet with linkedForm, then clears it with its own navigation.setParams (router.setParams did not clear it there). A successful link opens the sheet at 'You’re signed in'.

## Consequences

The signed-in Profile job can drop the success sheet if the page itself shows who is signed in. A new AuthError must be added to linkProblems in profile.logic.ts. ?state=loading on /sign-in shows the wait when devEnabled().
