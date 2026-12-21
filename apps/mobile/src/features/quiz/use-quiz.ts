import {
  answersFrom,
  applyFilters,
  chooseAnswer,
  filtersFromAnswers,
  type Listing,
  matchesText,
  measureFrom,
  nearestTown,
  noMatchesText,
  pickedAnswers,
  progressText,
  type QuizAnswers,
  type QuizQuestion,
  quizLength,
  quizQuestions,
  setFilters,
} from "@app/shared";
import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { useScreenPreview } from "../../dev/screen-preview";
import { useListings } from "../../store/listings";
import { useMyLocation } from "../../store/location";
import { usePhoneState } from "../../store/phone-state";

const questions = quizQuestions();
// How many small photos sit beside the match count.
const thumbCount = 3;

export type QuizStatus = "question" | "empty" | "loading" | "error";
// States the developer screen can force, to check each one against design/quiz-*.html.
export type QuizDevState = Exclude<QuizStatus, "question">;

export type QuizView = {
  status: QuizStatus;
  progress: string;
  step: number;
  steps: number;
  question: QuizQuestion;
  selected: string[];
  picked: { step: number; label: string }[];
  matches: { count: string; rest: string };
  thumbs: string[];
  noMatches: { title: string; body: string; seeAll: string };
  isLast: boolean;
  canGoBack: boolean;
};

export type QuizActions = {
  choose: (value: string) => void;
  next: () => void;
  back: () => void;
  goTo: (step: number) => void;
  close: () => void;
  changeAnswers: () => void;
  seeEverything: () => void;
  retry: () => void;
};

const clampStep = (step: number) => Math.min(Math.max(Math.trunc(step) || 0, 0), quizLength - 1);

export function useQuiz(devState: QuizDevState | null = null, startStep = 0): { view: QuizView; actions: QuizActions } {
  const router = useRouter();
  const { state, ready, update } = usePhoneState();
  const { listings: allListings, towns, now, status: listingsStatus, refresh } = useListings();
  const preview = useScreenPreview();
  const location = useMyLocation();
  const [step, setStep] = useState(clampStep(startStep));
  // null until the first tap, so the quiz starts from the filters kept on the phone once they are read.
  const [picked, setPicked] = useState<QuizAnswers | null>(null);
  const [showEmpty, setShowEmpty] = useState(false);
  // "Try again" clears a forced state.
  const [dismissed, setDismissed] = useState<QuizDevState | null>(null);
  const forced = devState !== null && devState !== dismissed ? devState : null;

  const answers = picked ?? answersFrom(state.filters);
  // The same listings and measuring point as Explore, so the count matches what Explore then shows.
  const town = towns.find((t) => t.slug === state.townSlug) ?? towns.find((t) => t.slug === "leeds") ?? towns[0];
  const listings: Listing[] = useMemo(() => {
    if (preview?.kind === "listings") return preview.listings;
    return allListings.filter((l) => nearestTown(l, towns)?.slug === town?.slug);
  }, [preview, town, allListings, towns]);
  const from = useMemo(
    () => (town ? measureFrom(town, location.point, towns) : { lat: 0, lng: 0 }),
    [town, location.point, towns],
  );
  const found = useMemo(
    () => applyFilters(listings, filtersFromAnswers(answers, state.filters), from, now),
    [listings, answers, state.filters, from, now],
  );

  const question = questions[step] ?? (questions[0] as QuizQuestion);
  const selected =
    question.key === "time" ? [answers.time] : question.key === "budget" ? [answers.budget] : answers.moods;
  const status: QuizStatus =
    forced === "loading" ||
    preview?.kind === "loading" ||
    !ready ||
    (!forced && !preview && listingsStatus === "loading")
      ? "loading"
      : forced === "error" || preview?.kind === "error" || (!forced && !preview && listingsStatus === "error")
        ? "error"
        : forced === "empty" || showEmpty
          ? "empty"
          : "question";

  const view: QuizView = {
    status,
    progress: progressText(step),
    step,
    steps: quizLength,
    question,
    selected,
    picked: pickedAnswers(answers, step),
    matches: matchesText(found.length, state.filters.day, answers, now),
    thumbs: found.slice(0, thumbCount).map((l) => l.photo),
    noMatches: noMatchesText(answers, state.filters.day, now),
    isLast: step === quizLength - 1,
    canGoBack: step > 0,
  };

  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  };
  const finish = (chosen: QuizAnswers) => {
    update((s) => setFilters(s, filtersFromAnswers(chosen, s.filters)));
    close();
  };

  const actions: QuizActions = {
    choose: (value) => setPicked(chooseAnswer(answers, question.key, value)),
    next: () => {
      if (found.length === 0) setShowEmpty(true);
      else if (step === quizLength - 1) finish(answers);
      else setStep(step + 1);
    },
    back: () => setStep(clampStep(step - 1)),
    goTo: (to) => setStep(clampStep(to)),
    close,
    changeAnswers: () => {
      setShowEmpty(false);
      setDismissed(forced);
    },
    seeEverything: () => finish({ time: "any", moods: [], budget: "any" }),
    retry: () => {
      setDismissed(forced);
      refresh();
    },
  };
  return { view, actions };
}
