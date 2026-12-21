# Developer states for the quiz

Recorded 2026-12-21 by the software factory, job `0d2f1c23-8c21-47be-87ec-b9e3c68c4af7`.

## Context

The quiz has empty, loading and error mockups, all drawn at question 2.

## Decision

/quiz?state=empty|loading|error forces a state and ?step=0..2 opens a question; both are read only when devEnabled() is true. The developer screen has 'Quiz: full/empty/loading/error' buttons that open step 1 (question 2). The quiz also follows the Explore screen preview (fake listings, loading, error). 'Try again' and 'Change my answers' clear a forced state.

## Consequences

Quiz tests open these routes with renderRouter('./app', { initialUrl: '/quiz?state=error&step=1' }). Option cards are buttons named '<title>, <subline>' with accessibilityState selected; earlier answers are chips named 'Change <answer>'; the count sits in testID 'quiz-matches'.
