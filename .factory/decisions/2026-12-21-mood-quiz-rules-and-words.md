# Mood quiz rules and words

Recorded 2026-12-21 by the software factory, job `0d2f1c23-8c21-47be-87ec-b9e3c68c4af7`.

## Context

The quiz needs its questions, answer rules, match count and sentences in one place.

## Decision

packages/shared/src/quiz.logic.ts holds quizQuestions() (time, mood, budget, with title, hint, options {value, title, subline, icon}), answersFrom(filters) (at most two moods), chooseAnswer(answers, key, value) (a third mood replaces the first), filtersFromAnswers(answers, current) (keeps day, distance and family order), matchCount using applyFilters, progressText, matchesText, noMatchesText and pickedAnswers. Option icons are names (QuizIcon) that the screen maps to Lucide icons.

## Consequences

Profile or other screens that set moods should reuse chooseAnswer or the same two-mood rule. The quiz counts exactly what Explore's results show, so both must keep using applyFilters.
