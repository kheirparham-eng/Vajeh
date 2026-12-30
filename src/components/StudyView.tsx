import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Pencil,
  Plus,
  RotateCcw,
  Shuffle,
  Volume2,
} from 'lucide-react';
import {
  computeSm2Outcome,
  diffDaysFromToday,
  formatIntervalShort,
  getLocalDateString,
  getMasteryStatus,
  isDueToday,
} from '../lib/sm2';
import { playCardFlipSound, playDailyCompleteChime } from '../lib/sounds';
import { speakEnglishWord } from '../lib/storage';
import type { ReviewRating, VocabEntry } from '../types/vocab';

interface StudyViewProps {
  entries: VocabEntry[];
  reviewedTodayCount: number;
  isModalOpen: boolean;
  soundEnabled: boolean;
  shuffleEnabled: boolean;
  onToggleShuffle: () => void;
  onRateEntry: (entryId: string, rating: ReviewRating, practiceOnly: boolean) => void;
  onEditEntry: (entry: VocabEntry) => void;
  onOpenAddModal: () => void;
  onNavigateLibrary: () => void;
}

function shuffleIds(ids: string[], avoidFirstId?: string): string[] {
  const result = [...ids];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  if (avoidFirstId && result.length > 1 && result[0] === avoidFirstId) {
    const swapIdx = 1 + Math.floor(Math.random() * (result.length - 1));
    [result[0], result[swapIdx]] = [result[swapIdx], result[0]];
  }
  return result;
}

const RATINGS: {
  key: ReviewRating;
  shortcut: string;
  label: string;
  textColor: string;
  hoverBg: string;
  hoverBorder: string;
  defaultBg?: string;
  defaultBorder?: string;
}[] = [
  {
    key: 'again',
    shortcut: '1',
    label: 'Again',
    textColor: 'text-[var(--clay)]',
    hoverBg: 'hover:bg-[var(--clay-soft)]',
    hoverBorder: 'hover:border-[var(--clay-border)]',
  },
  {
    key: 'hard',
    shortcut: '2',
    label: 'Hard',
    textColor: 'text-[var(--sand)]',
    hoverBg: 'hover:bg-[var(--sand-soft)]',
    hoverBorder: 'hover:border-[var(--sand-border)]',
  },
  {
    key: 'good',
    shortcut: '3',
    label: 'Good',
    textColor: 'text-[var(--sage)]',
    defaultBg: 'bg-[var(--sage-soft)]',
    defaultBorder: 'border-[var(--sage-border)]',
    hoverBg: 'hover:bg-[var(--sage-soft-hover)]',
    hoverBorder: 'hover:border-[var(--sage-fill)]',
  },
  {
    key: 'easy',
    shortcut: '4',
    label: 'Easy',
    textColor: 'text-[var(--sage-bright)]',
    hoverBg: 'hover:bg-[var(--sage-soft)]',
    hoverBorder: 'hover:border-[var(--sage-border)]',
  },
];

// Minimal floating confetti motes for daily completion celebration
const CELEBRATION_MOTES: {
  left: string;
  top: string;
  size: string;
  color: string;
  dx: string;
  rot: string;
  dur: string;
  delay: string;
  rounded: string;
}[] = [
  { left: '14%', top: '68%', size: 'h-2 w-2', color: 'var(--sage-fill)', dx: '-18px', rot: '90deg', dur: '2.6s', delay: '0.05s', rounded: 'rounded-full' },
  { left: '22%', top: '74%', size: 'h-2.5 w-1.5', color: 'var(--sand-fill)', dx: '12px', rot: '-120deg', dur: '2.9s', delay: '0.18s', rounded: 'rounded-sm' },
  { left: '31%', top: '64%', size: 'h-2 w-2', color: 'var(--sage-fill)', dx: '-10px', rot: '140deg', dur: '2.5s', delay: '0.1s', rounded: 'rounded-full' },
  { left: '39%', top: '72%', size: 'h-1.5 w-3', color: 'var(--sand-fill)', dx: '16px', rot: '80deg', dur: '3.0s', delay: '0.26s', rounded: 'rounded-full' },
  { left: '47%', top: '66%', size: 'h-2 w-2', color: 'var(--sage-fill)', dx: '-14px', rot: '-95deg', dur: '2.4s', delay: '0.02s', rounded: 'rounded-sm' },
  { left: '54%', top: '70%', size: 'h-2.5 w-1.5', color: 'var(--sand-fill)', dx: '14px', rot: '130deg', dur: '2.8s', delay: '0.14s', rounded: 'rounded-sm' },
  { left: '63%', top: '65%', size: 'h-2 w-2', color: 'var(--sage-fill)', dx: '20px', rot: '-110deg', dur: '2.7s', delay: '0.22s', rounded: 'rounded-full' },
  { left: '72%', top: '73%', size: 'h-1.5 w-3', color: 'var(--sand-fill)', dx: '-16px', rot: '105deg', dur: '3.1s', delay: '0.08s', rounded: 'rounded-full' },
  { left: '80%', top: '66%', size: 'h-2 w-2', color: 'var(--sage-fill)', dx: '12px', rot: '-85deg', dur: '2.6s', delay: '0.2s', rounded: 'rounded-sm' },
  { left: '86%', top: '72%', size: 'h-2 w-2', color: 'var(--sand-fill)', dx: '-12px', rot: '115deg', dur: '2.85s', delay: '0.3s', rounded: 'rounded-full' },
  { left: '26%', top: '58%', size: 'h-1.5 w-1.5', color: 'var(--sage-fill)', dx: '22px', rot: '60deg', dur: '2.4s', delay: '0.35s', rounded: 'rounded-full' },
  { left: '68%', top: '58%', size: 'h-1.5 w-1.5', color: 'var(--sand-fill)', dx: '-20px', rot: '-70deg', dur: '2.5s', delay: '0.28s', rounded: 'rounded-full' },
];

interface RatingFeedbackState {
  id: number;
  rating: ReviewRating;
  label: string;
}

export const StudyView: React.FC<StudyViewProps> = ({
  entries,
  reviewedTodayCount,
  isModalOpen,
  soundEnabled,
  shuffleEnabled,
  onToggleShuffle,
  onRateEntry,
  onEditEntry,
  onOpenAddModal,
  onNavigateLibrary,
}) => {
  const todayStr = getLocalDateString();
  const [practiceMode, setPracticeMode] = useState(false);
  const [queueIds, setQueueIds] = useState<string[]>([]);
  const [isFlipped, setIsFlipped] = useState(false);
  const [exitingRating, setExitingRating] = useState<ReviewRating | null>(null);
  const [cardRenderKey, setCardRenderKey] = useState(0);
  const [sessionReviewed, setSessionReviewed] = useState(0);
  const [ratingFeedback, setRatingFeedback] = useState<RatingFeedbackState | null>(null);
  const [celebrationKey, setCelebrationKey] = useState(0);

  const entryMap = useMemo(() => {
    const map = new Map<string, VocabEntry>();
    for (const item of entries) {
      map.set(item.id, item);
    }
    return map;
  }, [entries]);

  const dueEntries = useMemo(() => {
    return entries
      .filter((entry) => isDueToday(entry, todayStr))
      .sort((a, b) => {
        const diffA = diffDaysFromToday(a.nextReviewDate, todayStr);
        const diffB = diffDaysFromToday(b.nextReviewDate, todayStr);
        if (diffA !== diffB) return diffA - diffB;
        return a.createdAt.localeCompare(b.createdAt);
      });
  }, [entries, todayStr]);

  // Keep queue synchronized when entries are added, deleted, or imported
  useEffect(() => {
    if (practiceMode) {
      setQueueIds((prev) => prev.filter((id) => entryMap.has(id)));
      return;
    }

    const dueSet = new Set(dueEntries.map((e) => e.id));
    setQueueIds((prev) => {
      const kept = prev.filter((id) => dueSet.has(id));
      const keptSet = new Set(kept);
      const newlyDue = dueEntries.map((e) => e.id).filter((id) => !keptSet.has(id));
      if (kept.length === 0 && shuffleEnabled) {
        return shuffleIds(newlyDue);
      }
      const additions = shuffleEnabled ? shuffleIds(newlyDue) : newlyDue;
      return [...kept, ...additions];
    });
  }, [dueEntries, entryMap, practiceMode, shuffleEnabled]);

  // Re-order active queue immediately when shuffle preference is toggled
  const sortIdsByDueOrder = useCallback(
    (ids: string[]) => {
      return [...ids].sort((idA, idB) => {
        const a = entryMap.get(idA);
        const b = entryMap.get(idB);
        if (!a || !b) return 0;
        const diffA = diffDaysFromToday(a.nextReviewDate, todayStr);
        const diffB = diffDaysFromToday(b.nextReviewDate, todayStr);
        if (diffA !== diffB) return diffA - diffB;
        return a.createdAt.localeCompare(b.createdAt);
      });
    },
    [entryMap, todayStr]
  );

  const handleToggleOrder = () => {
    if (exitingRating) return;
    const nextShuffled = !shuffleEnabled;
    onToggleShuffle();
    setQueueIds((prev) => {
      if (prev.length <= 1) return prev;
      return nextShuffled ? shuffleIds(prev, prev[0]) : sortIdsByDueOrder(prev);
    });
    setIsFlipped(false);
    setCardRenderKey((k) => k + 1);
  };

  const handleReshuffleNow = () => {
    if (exitingRating || queueIds.length <= 1) return;
    setQueueIds((prev) => shuffleIds(prev, prev[0]));
    setIsFlipped(false);
    setCardRenderKey((k) => k + 1);
  };

  const currentEntry: VocabEntry | null =
    queueIds.length > 0 ? entryMap.get(queueIds[0]) ?? null : null;

  const outcomePreviews = useMemo(() => {
    if (!currentEntry) return null;
    return {
      again: computeSm2Outcome(currentEntry, 'again', todayStr).previewLabel,
      hard: computeSm2Outcome(currentEntry, 'hard', todayStr).previewLabel,
      good: computeSm2Outcome(currentEntry, 'good', todayStr).previewLabel,
      easy: computeSm2Outcome(currentEntry, 'easy', todayStr).previewLabel,
    };
  }, [currentEntry, todayStr]);

  const handleFlip = useCallback(() => {
    if (!currentEntry || exitingRating) return;
    playCardFlipSound(soundEnabled);
    setIsFlipped((prev) => !prev);
  }, [currentEntry, exitingRating, soundEnabled]);

  const handleRate = useCallback(
    (rating: ReviewRating) => {
      if (!currentEntry || !isFlipped || exitingRating) return;

      const ratedId = currentEntry.id;
      const previewText = practiceMode
        ? rating === 'again'
          ? 'Repeat soon'
          : 'Next card'
        : outcomePreviews?.[rating] ?? '';

      setExitingRating(rating);
      setRatingFeedback({
        id: Date.now(),
        rating,
        label: previewText,
      });

      const willComplete = queueIds.length === 1 && rating !== 'again';

      window.setTimeout(() => {
        onRateEntry(ratedId, rating, practiceMode);
        setSessionReviewed((count) => count + 1);
        setQueueIds((prev) => {
          const rest = prev.slice(1);
          if (rating === 'again') {
            const insertAt = Math.min(2, rest.length);
            return [...rest.slice(0, insertAt), ratedId, ...rest.slice(insertAt)];
          }
          return rest;
        });
        setIsFlipped(false);
        setExitingRating(null);
        setCardRenderKey((k) => k + 1);
        if (willComplete) {
          setCelebrationKey((k) => k + 1);
          playDailyCompleteChime(soundEnabled);
        }
      }, 210);
    },
    [
      currentEntry,
      isFlipped,
      exitingRating,
      onRateEntry,
      practiceMode,
      outcomePreviews,
      queueIds.length,
      soundEnabled,
    ]
  );

  // Clear floating rating feedback after its animation finishes
  useEffect(() => {
    if (!ratingFeedback) return;
    const timer = window.setTimeout(() => {
      setRatingFeedback(null);
    }, 750);
    return () => window.clearTimeout(timer);
  }, [ratingFeedback]);

  const handleStartPractice = (forceRandom = false) => {
    const ordered = [...entries]
      .sort((a, b) => a.nextReviewDate.localeCompare(b.nextReviewDate))
      .map((e) => e.id);
    const shouldShuffle = forceRandom || shuffleEnabled;
    if (forceRandom && !shuffleEnabled) {
      onToggleShuffle();
    }
    setPracticeMode(true);
    setQueueIds(shouldShuffle ? shuffleIds(ordered) : ordered);
    setIsFlipped(false);
    setCardRenderKey((k) => k + 1);
    setSessionReviewed(0);
  };

  const handleExitPractice = () => {
    setPracticeMode(false);
    setIsFlipped(false);
    const dueIds = dueEntries.map((e) => e.id);
    setQueueIds(shuffleEnabled ? shuffleIds(dueIds) : dueIds);
    setCardRenderKey((k) => k + 1);
  };

  // Keyboard shortcuts: Space to flip, 1-4 to grade, P to pronounce
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isModalOpen) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      if (event.code === 'Space') {
        if (currentEntry) {
          event.preventDefault();
          handleFlip();
        }
        return;
      }

      if (event.key.toLowerCase() === 'p' && currentEntry) {
        event.preventDefault();
        speakEnglishWord(currentEntry.english);
        return;
      }

      if (!isFlipped || !currentEntry) return;

      if (event.key === '1') {
        event.preventDefault();
        handleRate('again');
      } else if (event.key === '2') {
        event.preventDefault();
        handleRate('hard');
      } else if (event.key === '3') {
        event.preventDefault();
        handleRate('good');
      } else if (event.key === '4') {
        event.preventDefault();
        handleRate('easy');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentEntry, handleFlip, handleRate, isFlipped, isModalOpen]);

  // Empty deck state
  if (entries.length === 0) {
    return (
      <div className="mx-auto max-w-2xl py-6 sm:py-10 animate-view-fade">
        <div className="solid-elevated-card rounded-3xl px-6 py-12 sm:px-8 sm:py-14 text-center">
          <h2 className="font-display text-2xl font-medium tracking-tight text-[var(--ink-display)] text-balance">
            Your lexicon is empty
          </h2>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[var(--ink-secondary)]">
            Add your first English word with its Persian meaning to begin spaced repetition reviews. Everything stays saved locally in your browser.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onOpenAddModal}
              className="btn-tactile inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--sage-border)] bg-[var(--sage-soft)] px-5 py-2.5 text-sm font-medium text-[var(--sage-ink)] hover:bg-[var(--sage-soft-hover)] whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4 text-[var(--sage)]" />
              Add First Word
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Caught up state with subtle celebration confetti & glowing shimmer
  if (!currentEntry) {
    return (
      <div className="mx-auto max-w-2xl py-4 sm:py-8 animate-view-fade">
        <div
          key={celebrationKey}
          className="solid-elevated-card relative overflow-hidden rounded-3xl px-6 py-11 sm:px-8 sm:py-14 text-center"
        >
          {/* Minimal Floating Confetti Motes */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden"
          >
            {CELEBRATION_MOTES.map((mote, index) => (
              <span
                key={index}
                className={`animate-celebration-mote absolute block ${mote.size} ${mote.rounded}`}
                style={
                  {
                    left: mote.left,
                    top: mote.top,
                    backgroundColor: mote.color,
                    '--mote-dx': mote.dx,
                    '--mote-rot': mote.rot,
                    '--mote-dur': mote.dur,
                    '--mote-delay': mote.delay,
                  } as React.CSSProperties
                }
              />
            ))}
          </div>

          {/* Glowing Check Badge */}
          <div className="relative mx-auto mb-5 sm:mb-6 flex h-14 w-14 items-center justify-center">
            <span
              aria-hidden="true"
              className="animate-completion-halo absolute inset-0 rounded-2xl blur-xl"
              style={{ backgroundColor: 'var(--sage-soft-hover)' }}
            />
            <div className="relative flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--sage-border)] bg-[var(--sage-soft)] text-[var(--sage)]">
              <Check className="h-5 w-5" />
            </div>
          </div>

          <h2 className="relative font-display text-2xl sm:text-3xl font-medium tracking-tight text-[var(--ink-display)] text-balance">
            {practiceMode ? 'Practice session complete' : 'All caught up for today'}
          </h2>

          <p className="relative mx-auto mt-3 max-w-md text-sm leading-relaxed text-[var(--ink-secondary)]">
            {practiceMode
              ? `You walked through ${sessionReviewed} words in practice mode. Your SM-2 schedule remains untouched.`
              : reviewedTodayCount > 0
                ? `You completed ${reviewedTodayCount} review${reviewedTodayCount === 1 ? '' : 's'} today. Your next due words will return automatically when memory begins to fade.`
                : 'No words are scheduled for review today. You can practice your full deck anytime or add new vocabulary.'}
          </p>

          <div className="relative mt-7 sm:mt-8 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => handleStartPractice(true)}
              className="btn-tactile inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[var(--sage-border)] bg-[var(--sage-soft)] px-5 py-2.5 text-sm font-medium text-[var(--sage-ink)] hover:bg-[var(--sage-soft-hover)] whitespace-nowrap shrink-0"
            >
              <Shuffle className="h-4 w-4 text-[var(--sage)]" />
              Practice Random ({entries.length})
            </button>

            <button
              type="button"
              onClick={() => handleStartPractice(false)}
              className="btn-tactile inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[var(--divider-strong)] bg-[var(--subtle-bg)] px-5 py-2.5 text-sm font-medium text-[var(--ink-primary)] hover:bg-[var(--subtle-bg-hover)] whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-4 w-4 text-[var(--ink-secondary)]" />
              Practice All
            </button>

            <button
              type="button"
              onClick={onNavigateLibrary}
              className="btn-tactile inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[var(--divider-strong)] bg-[var(--subtle-bg)] px-5 py-2.5 text-sm font-medium text-[var(--ink-primary)] hover:bg-[var(--subtle-bg-hover)] whitespace-nowrap shrink-0"
            >
              <BookOpen className="h-4 w-4 text-[var(--ink-secondary)]" />
              Browse Vocabulary
            </button>
          </div>
        </div>
      </div>
    );
  }

  const mastery = getMasteryStatus(currentEntry);
  const masteryLabel =
    mastery === 'new' ? 'New' : mastery === 'mastered' ? 'Mastered' : 'Learning';

  const pulseClass = exitingRating ? `card-pulse-${exitingRating}` : '';

  return (
    <div className="mx-auto max-w-2xl animate-view-fade">
      {/* Subtle Session Context Row + Random Order Controls */}
      <div className="mb-3 sm:mb-4 flex flex-wrap items-center justify-between gap-2.5 px-1 text-xs text-[var(--ink-secondary)]">
        <div className="flex flex-wrap items-center gap-2">
          <span className={practiceMode ? 'text-[var(--sand)] font-medium' : 'text-[var(--sage)] font-medium'}>
            {practiceMode ? 'Practice mode' : 'Due queue'}
          </span>
          <span aria-hidden="true" className="text-[var(--divider-strong)]">·</span>
          <span className="font-mono tabular-nums text-[var(--ink-primary)]">
            {queueIds.length} remaining
          </span>
          {practiceMode && (
            <>
              <span aria-hidden="true" className="text-[var(--divider-strong)]">·</span>
              <button
                type="button"
                onClick={handleExitPractice}
                className="text-[var(--ink-secondary)] underline decoration-[var(--divider-strong)] underline-offset-4 hover:text-[var(--ink-primary)] transition-colors"
              >
                Exit practice
              </button>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleToggleOrder}
            aria-pressed={shuffleEnabled}
            title={
              shuffleEnabled
                ? 'Studying in random order (click for due order)'
                : 'Studying in due order (click for random order)'
            }
            className={`btn-tactile inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border px-3 py-1 text-xs font-medium whitespace-nowrap ${
              shuffleEnabled
                ? 'border-[var(--sage-border)] bg-[var(--sage-soft)] text-[var(--sage-ink)]'
                : 'border-[var(--divider)] bg-[var(--subtle-bg)] text-[var(--ink-secondary)] hover:bg-[var(--subtle-bg-hover)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <Shuffle className="h-3.5 w-3.5" />
            <span>{shuffleEnabled ? 'Random' : 'Due order'}</span>
          </button>

          {shuffleEnabled && queueIds.length > 1 && (
            <button
              type="button"
              onClick={handleReshuffleNow}
              title="Shuffle remaining cards again"
              aria-label="Shuffle remaining cards again"
              className="btn-tactile inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[var(--divider)] bg-[var(--subtle-bg)] px-2.5 py-1 text-xs text-[var(--ink-secondary)] hover:bg-[var(--subtle-bg-hover)] hover:text-[var(--ink-primary)] whitespace-nowrap"
            >
              <RotateCcw className="h-3 w-3" />
              <span className="hidden sm:inline">Reshuffle</span>
            </button>
          )}
        </div>
      </div>

      {/* 3D Flip Flashcard Container with Slide/Fade Transition & Floating Rating Pulse */}
      <div className="relative">
        {ratingFeedback && (
          <div
            key={ratingFeedback.id}
            aria-live="polite"
            className={`animate-feedback-float pointer-events-none absolute left-1/2 -top-3 z-30 rounded-xl border px-3 py-1 font-mono text-xs font-medium shadow-sm ${
              ratingFeedback.rating === 'again'
                ? 'border-[var(--clay-border)] bg-[var(--modal-bg)] text-[var(--clay)]'
                : ratingFeedback.rating === 'hard'
                  ? 'border-[var(--sand-border)] bg-[var(--modal-bg)] text-[var(--sand)]'
                  : 'border-[var(--sage-border)] bg-[var(--modal-bg)] text-[var(--sage)]'
            }`}
          >
            {ratingFeedback.label}
          </div>
        )}

        <div
          key={`${currentEntry.id}-${cardRenderKey}`}
          className={`card-scene card-stage ${
            exitingRating ? 'animate-card-exit' : 'animate-card-enter'
          }`}
        >
          <div
            className={`card-inner min-h-[340px] sm:min-h-[430px] ${
              isFlipped ? 'is-flipped' : ''
            }`}
          >
            {/* FRONT FACE (100% Opaque Solid Surface — English Prompt) */}
            <div
              onClick={handleFlip}
              role="button"
              tabIndex={isFlipped ? -1 : 0}
              aria-hidden={isFlipped}
              aria-label={`Flashcard front for ${currentEntry.english}. Tap or press Space to reveal Persian meaning.`}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleFlip();
                }
              }}
              className={`card-face card-face-front flex flex-col justify-between rounded-3xl p-5 sm:p-10 text-left select-none ${pulseClass}`}
            >
              {/* Card Header Metadata */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 pt-2 sm:pt-1 text-xs text-[var(--ink-secondary)]">
                  <span className="capitalize font-medium text-[var(--sand)]">
                    {currentEntry.partOfSpeech}
                  </span>
                  <span aria-hidden="true" className="text-[var(--divider-strong)]">·</span>
                  <span>{masteryLabel}</span>
                  {currentEntry.tags.length > 0 && (
                    <>
                      <span aria-hidden="true" className="text-[var(--divider-strong)]">·</span>
                      <span className="text-[var(--ink-muted)] truncate max-w-[160px] sm:max-w-none">
                        {currentEntry.tags.join(' / ')}
                      </span>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    tabIndex={isFlipped ? -1 : 0}
                    onClick={(e) => {
                      e.stopPropagation();
                      speakEnglishWord(currentEntry.english);
                    }}
                    aria-label={`Pronounce ${currentEntry.english}`}
                    title="Listen (P)"
                    className="btn-tactile flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-xl text-[var(--ink-secondary)] hover:bg-[var(--subtle-bg-hover)] hover:text-[var(--ink-primary)]"
                  >
                    <Volume2 className="h-[18px] w-[18px] sm:h-4 sm:w-4" />
                  </button>
                  <button
                    type="button"
                    tabIndex={isFlipped ? -1 : 0}
                    onClick={(e) => {
                      e.stopPropagation();
                      onEditEntry(currentEntry);
                    }}
                    aria-label={`Edit ${currentEntry.english}`}
                    title="Edit word"
                    className="btn-tactile flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-xl text-[var(--ink-secondary)] hover:bg-[var(--subtle-bg-hover)] hover:text-[var(--ink-primary)]"
                  >
                    <Pencil className="h-[18px] w-[18px] sm:h-4 sm:w-4" />
                  </button>
                </div>
              </div>

              {/* Front Focal Word */}
              <div className="my-auto py-6 sm:py-8 px-1 text-center">
                <h2
                  dir="ltr"
                  className="font-display text-3xl sm:text-5xl font-medium tracking-tight text-[var(--ink-display)] break-words text-balance"
                >
                  {currentEntry.english}
                </h2>

                {currentEntry.ipa && (
                  <p
                    dir="ltr"
                    className="mt-3 sm:mt-4 font-mono text-sm sm:text-base text-[var(--sage)] tracking-wide break-words"
                  >
                    {currentEntry.ipa}
                  </p>
                )}
              </div>

              {/* Subtle Front Footer */}
              <div className="flex items-center justify-center border-t border-[var(--divider)] pt-3.5 sm:pt-4 text-xs text-[var(--ink-muted)]">
                <span className="sm:hidden">Tap card to reveal meaning</span>
                <span className="hidden sm:inline">Tap card or press Space to reveal meaning</span>
              </div>
            </div>

            {/* BACK FACE (100% Opaque Solid Surface — Persian Meaning & Example) */}
            <div
              onClick={handleFlip}
              role="button"
              tabIndex={isFlipped ? 0 : -1}
              aria-hidden={!isFlipped}
              aria-label={`Flashcard back showing Persian meaning for ${currentEntry.english}.`}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleFlip();
                }
              }}
              className={`card-face card-face-back flex flex-col justify-between rounded-3xl p-5 sm:p-10 text-left select-none ${pulseClass}`}
            >
              {/* Compact English reference at top */}
              <div className="flex items-start justify-between gap-3 border-b border-[var(--divider)] pb-3.5 sm:pb-4">
                <div className="min-w-0 pt-1">
                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                    <span
                      dir="ltr"
                      className="font-display text-lg sm:text-2xl font-medium text-[var(--ink-display)] break-words"
                    >
                      {currentEntry.english}
                    </span>
                    {currentEntry.ipa && (
                      <span dir="ltr" className="font-mono text-xs text-[var(--sage)]">
                        {currentEntry.ipa}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--ink-muted)]">
                    <span className="capitalize font-medium text-[var(--sand)]">
                      {currentEntry.partOfSpeech}
                    </span>
                    {currentEntry.tags.length > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="truncate max-w-[180px] sm:max-w-none">
                          {currentEntry.tags.join(' / ')}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    tabIndex={isFlipped ? 0 : -1}
                    onClick={(e) => {
                      e.stopPropagation();
                      speakEnglishWord(currentEntry.english);
                    }}
                    aria-label={`Pronounce ${currentEntry.english}`}
                    title="Listen (P)"
                    className="btn-tactile flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-xl text-[var(--ink-secondary)] hover:bg-[var(--subtle-bg-hover)] hover:text-[var(--ink-primary)]"
                  >
                    <Volume2 className="h-[18px] w-[18px] sm:h-4 sm:w-4" />
                  </button>
                  <button
                    type="button"
                    tabIndex={isFlipped ? 0 : -1}
                    onClick={(e) => {
                      e.stopPropagation();
                      onEditEntry(currentEntry);
                    }}
                    aria-label={`Edit ${currentEntry.english}`}
                    title="Edit word"
                    className="btn-tactile flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-xl text-[var(--ink-secondary)] hover:bg-[var(--subtle-bg-hover)] hover:text-[var(--ink-primary)]"
                  >
                    <Pencil className="h-[18px] w-[18px] sm:h-4 sm:w-4" />
                  </button>
                </div>
              </div>

              {/* Persian Meaning Centerpiece (scroll-safe on very short screens) */}
              <div className="my-auto max-h-[210px] sm:max-h-none overflow-y-auto overscroll-contain py-4 sm:py-6">
                <p
                  dir="rtl"
                  lang="fa"
                  className="persian-text text-right text-xl sm:text-3xl font-medium text-[var(--ink-persian)] break-words"
                >
                  {currentEntry.persian}
                </p>

                {currentEntry.example && (
                  <p
                    dir="ltr"
                    className="mt-4 sm:mt-6 border-t border-[var(--divider)] pt-4 sm:pt-5 text-sm sm:text-[15px] leading-relaxed text-[var(--ink-secondary)] break-words"
                  >
                    “{currentEntry.example}”
                  </p>
                )}
              </div>

              {/* Quiet SM-2 State Footer */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--divider)] pt-3.5 sm:pt-4 text-xs text-[var(--ink-muted)] tabular-nums">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span>
                    Interval{' '}
                    <span className="font-mono text-[var(--ink-secondary)]">
                      {currentEntry.interval > 0
                        ? formatIntervalShort(currentEntry.interval)
                        : 'New'}
                    </span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Ease{' '}
                    <span className="font-mono text-[var(--ink-secondary)]">
                      {currentEntry.easeFactor.toFixed(2)}
                    </span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Streak{' '}
                    <span className="font-mono text-[var(--ink-secondary)]">
                      {currentEntry.repetitions}
                    </span>
                  </span>
                </div>
                <span className="hidden sm:inline">Tap to flip back</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Thumb-Friendly Action Controls Below Card (>= 52px tall) */}
      <div className="mt-4 sm:mt-6">
        {!isFlipped ? (
          <button
            type="button"
            onClick={handleFlip}
            className="btn-tactile glass-panel flex min-h-[52px] w-full items-center justify-center gap-3 rounded-2xl border-[var(--sage-border)] bg-[var(--sage-soft)] px-6 py-3.5 text-sm font-medium text-[var(--sage-ink)] hover:bg-[var(--sage-soft-hover)]"
          >
            <span>Show Meaning</span>
            <span className="hidden sm:inline font-mono text-xs text-[var(--ink-secondary)]">
              Space
            </span>
          </button>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 sm:grid-cols-4 animate-view-fade">
            {RATINGS.map((item) => (
              <button
                key={item.key}
                type="button"
                disabled={exitingRating !== null}
                onClick={() => handleRate(item.key)}
                className={`btn-tactile glass-panel flex min-h-[58px] sm:min-h-[60px] flex-col items-center justify-center gap-1 rounded-2xl px-3 py-3 text-center disabled:opacity-60 ${
                  item.defaultBg ?? ''
                } ${item.defaultBorder ?? ''} ${item.hoverBg} ${item.hoverBorder}`}
              >
                <div className="flex items-center gap-1.5">
                  <span className="hidden sm:inline font-mono text-[11px] text-[var(--ink-muted)]">
                    {item.shortcut}
                  </span>
                  <span className={`text-sm font-medium ${item.textColor}`}>
                    {item.label}
                  </span>
                </div>
                <span className="font-mono text-[11px] text-[var(--ink-secondary)] tabular-nums">
                  {practiceMode
                    ? item.key === 'again'
                      ? 'Repeat'
                      : 'Next'
                    : outcomePreviews?.[item.key]}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
