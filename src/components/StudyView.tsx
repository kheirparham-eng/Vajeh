import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Pencil,
  Plus,
  RotateCcw,
  Volume2,
  BookOpen,
} from 'lucide-react';
import {
  computeSm2Outcome,
  diffDaysFromToday,
  formatIntervalShort,
  getLocalDateString,
  getMasteryStatus,
  isDueToday,
} from '../lib/sm2';
import { speakEnglishWord } from '../lib/storage';
import type { ReviewRating, VocabEntry } from '../types/vocab';

interface StudyViewProps {
  entries: VocabEntry[];
  reviewedTodayCount: number;
  isModalOpen: boolean;
  onRateEntry: (entryId: string, rating: ReviewRating, practiceOnly: boolean) => void;
  onEditEntry: (entry: VocabEntry) => void;
  onOpenAddModal: () => void;
  onNavigateLibrary: () => void;
}

const RATINGS: {
  key: ReviewRating;
  shortcut: string;
  label: string;
  accentClass: string;
  surfaceClass: string;
}[] = [
  {
    key: 'again',
    shortcut: '1',
    label: 'Again',
    accentClass: 'text-[#D6AAA0]',
    surfaceClass:
      'hover:bg-[#C99B92]/12 hover:border-[#C99B92]/35 focus-visible:border-[#C99B92]/50',
  },
  {
    key: 'hard',
    shortcut: '2',
    label: 'Hard',
    accentClass: 'text-[#D9C892]',
    surfaceClass:
      'hover:bg-[#D9C892]/12 hover:border-[#D9C892]/35 focus-visible:border-[#D9C892]/50',
  },
  {
    key: 'good',
    shortcut: '3',
    label: 'Good',
    accentClass: 'text-[#94AE9A]',
    surfaceClass:
      'bg-[#94AE9A]/[0.08] border-[#94AE9A]/25 hover:bg-[#94AE9A]/16 hover:border-[#94AE9A]/45',
  },
  {
    key: 'easy',
    shortcut: '4',
    label: 'Easy',
    accentClass: 'text-[#B8D0BD]',
    surfaceClass:
      'hover:bg-[#94AE9A]/12 hover:border-[#94AE9A]/35 focus-visible:border-[#94AE9A]/50',
  },
];

export const StudyView: React.FC<StudyViewProps> = ({
  entries,
  reviewedTodayCount,
  isModalOpen,
  onRateEntry,
  onEditEntry,
  onOpenAddModal,
  onNavigateLibrary,
}) => {
  const todayStr = getLocalDateString();
  const [practiceMode, setPracticeMode] = useState(false);
  const [queueIds, setQueueIds] = useState<string[]>([]);
  const [isFlipped, setIsFlipped] = useState(false);
  const [cardTransitioning, setCardTransitioning] = useState(false);
  const [sessionReviewed, setSessionReviewed] = useState(0);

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
      return [...kept, ...newlyDue];
    });
  }, [dueEntries, entryMap, practiceMode]);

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
    if (!currentEntry || cardTransitioning) return;
    setIsFlipped((prev) => !prev);
  }, [currentEntry, cardTransitioning]);

  const handleRate = useCallback(
    (rating: ReviewRating) => {
      if (!currentEntry || !isFlipped || cardTransitioning) return;

      const ratedId = currentEntry.id;
      setCardTransitioning(true);
      setIsFlipped(false);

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
        setCardTransitioning(false);
      }, 170);
    },
    [currentEntry, isFlipped, cardTransitioning, onRateEntry, practiceMode]
  );

  const handleStartPractice = () => {
    const ordered = [...entries]
      .sort((a, b) => a.nextReviewDate.localeCompare(b.nextReviewDate))
      .map((e) => e.id);
    setPracticeMode(true);
    setQueueIds(ordered);
    setIsFlipped(false);
    setSessionReviewed(0);
  };

  const handleExitPractice = () => {
    setPracticeMode(false);
    setIsFlipped(false);
    setQueueIds(dueEntries.map((e) => e.id));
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
      <div className="mx-auto max-w-2xl py-10">
        <div className="glass-card-elevated rounded-3xl px-8 py-14 text-center">
          <h2 className="font-display text-2xl font-medium tracking-tight text-[#E9ECE8] text-balance">
            Your lexicon is empty
          </h2>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[#A4ABA5]">
            Add your first English word with its Persian meaning to begin spaced repetition reviews. Everything stays saved locally in your browser.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onOpenAddModal}
              className="inline-flex items-center gap-2 rounded-xl bg-[#94AE9A]/20 border border-[#94AE9A]/40 px-5 py-2.5 text-sm font-medium text-[#E9ECE8] hover:bg-[#94AE9A]/30 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4 text-[#B8D0BD]" />
              Add First Word
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Caught up state
  if (!currentEntry) {
    return (
      <div className="mx-auto max-w-2xl py-8">
        <div className="glass-card-elevated rounded-3xl px-8 py-14 text-center">
          <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#94AE9A]/14 border border-[#94AE9A]/30 text-[#94AE9A]">
            <Check className="h-5 w-5" />
          </div>

          <h2 className="font-display text-2xl sm:text-3xl font-medium tracking-tight text-[#E9ECE8] text-balance">
            {practiceMode ? 'Practice session complete' : 'All caught up for today'}
          </h2>

          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[#A4ABA5]">
            {practiceMode
              ? `You walked through ${sessionReviewed} words in practice mode. Your SM-2 schedule remains untouched.`
              : reviewedTodayCount > 0
                ? `You completed ${reviewedTodayCount} review${reviewedTodayCount === 1 ? '' : 's'} today. Your next due words will return automatically when memory begins to fade.`
                : 'No words are scheduled for review today. You can practice your full deck anytime or add new vocabulary.'}
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleStartPractice}
              className="inline-flex items-center gap-2 rounded-xl bg-[#94AE9A]/18 border border-[#94AE9A]/35 px-5 py-2.5 text-sm font-medium text-[#E9ECE8] hover:bg-[#94AE9A]/28 transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-4 w-4 text-[#B8D0BD]" />
              Practice All ({entries.length})
            </button>

            <button
              type="button"
              onClick={onNavigateLibrary}
              className="inline-flex items-center gap-2 rounded-xl bg-white/[0.04] border border-white/10 px-5 py-2.5 text-sm font-medium text-[#D6DBD6] hover:bg-white/[0.08] transition-colors whitespace-nowrap shrink-0"
            >
              <BookOpen className="h-4 w-4 text-[#A4ABA5]" />
              Browse Vocabulary
            </button>

            <button
              type="button"
              onClick={onOpenAddModal}
              className="inline-flex items-center gap-2 rounded-xl bg-white/[0.04] border border-white/10 px-5 py-2.5 text-sm font-medium text-[#D6DBD6] hover:bg-white/[0.08] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4 text-[#D9C892]" />
              Add Word
            </button>
          </div>
        </div>
      </div>
    );
  }

  const mastery = getMasteryStatus(currentEntry);
  const masteryLabel =
    mastery === 'new' ? 'New' : mastery === 'mastered' ? 'Mastered' : 'Learning';

  return (
    <div className="mx-auto max-w-2xl">
      {/* Subtle Session Context Row */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4 px-1 text-xs text-[#A4ABA5]">
        <div className="flex items-center gap-2">
          <span className={practiceMode ? 'text-[#D9C892]' : 'text-[#94AE9A]'}>
            {practiceMode ? 'Practice mode' : 'Due queue'}
          </span>
          <span aria-hidden="true" className="text-white/20">·</span>
          <span className="font-mono tabular-nums text-[#E9ECE8]">
            {queueIds.length} remaining
          </span>
          {practiceMode && (
            <>
              <span aria-hidden="true" className="text-white/20">·</span>
              <button
                type="button"
                onClick={handleExitPractice}
                className="text-[#A4ABA5] underline decoration-white/20 underline-offset-4 hover:text-[#E9ECE8] transition-colors"
              >
                Exit practice
              </button>
            </>
          )}
        </div>

        <div className="hidden sm:flex items-center gap-3 text-[#737B75]">
          <span>Space to flip</span>
          <span aria-hidden="true">·</span>
          <span>1–4 to rate</span>
          <span aria-hidden="true">·</span>
          <span>P to listen</span>
        </div>
      </div>

      {/* 3D Flip Flashcard */}
      <div className="card-scene">
        <div
          className={`card-inner min-h-[390px] sm:min-h-[430px] ${
            isFlipped ? 'is-flipped' : ''
          } ${cardTransitioning ? 'opacity-60' : 'opacity-100'}`}
        >
          {/* FRONT FACE (English Prompt) */}
          <div
            onClick={handleFlip}
            role="button"
            tabIndex={0}
            aria-label={`Flashcard front for ${currentEntry.english}. Press Space or click to reveal Persian meaning.`}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleFlip();
              }
            }}
            className="card-face card-face-front glass-card-elevated absolute inset-0 flex flex-col justify-between rounded-3xl p-7 sm:p-10 text-left select-none"
          >
            {/* Card Header Metadata — Clean unboxed text */}
            <div className="flex items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#A4ABA5]">
                <span className="capitalize text-[#D9C892]">{currentEntry.partOfSpeech}</span>
                <span aria-hidden="true" className="text-white/20">·</span>
                <span>{masteryLabel}</span>
                {currentEntry.tags.length > 0 && (
                  <>
                    <span aria-hidden="true" className="text-white/20">·</span>
                    <span className="text-[#737B75]">
                      {currentEntry.tags.join(' / ')}
                    </span>
                  </>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    speakEnglishWord(currentEntry.english);
                  }}
                  aria-label={`Pronounce ${currentEntry.english}`}
                  title="Listen (P)"
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-[#A4ABA5] hover:bg-white/[0.06] hover:text-[#E9ECE8] transition-colors"
                >
                  <Volume2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onEditEntry(currentEntry);
                  }}
                  aria-label={`Edit ${currentEntry.english}`}
                  title="Edit word"
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-[#A4ABA5] hover:bg-white/[0.06] hover:text-[#E9ECE8] transition-colors"
                >
                  <Pencil className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Front Focal Word */}
            <div className="my-auto py-8 text-center">
              <h2
                dir="ltr"
                className="font-display text-4xl sm:text-5xl font-medium tracking-tight text-[#EEF1ED] text-balance"
              >
                {currentEntry.english}
              </h2>

              {currentEntry.ipa && (
                <p
                  dir="ltr"
                  className="mt-4 font-mono text-sm sm:text-base text-[#94AE9A]/90 tracking-wide"
                >
                  {currentEntry.ipa}
                </p>
              )}
            </div>

            {/* Subtle Front Footer */}
            <div className="flex items-center justify-center border-t border-white/[0.06] pt-4 text-xs text-[#737B75]">
              <span>Tap card or press Space to reveal meaning</span>
            </div>
          </div>

          {/* BACK FACE (Persian Meaning & Example) */}
          <div
            onClick={handleFlip}
            role="button"
            tabIndex={0}
            aria-label={`Flashcard back showing Persian meaning for ${currentEntry.english}.`}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleFlip();
              }
            }}
            className="card-face card-face-back glass-card-elevated absolute inset-0 flex flex-col justify-between rounded-3xl p-7 sm:p-10 text-left"
          >
            {/* Compact English reference at top */}
            <div className="flex items-start justify-between gap-4 border-b border-white/[0.07] pb-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span
                    dir="ltr"
                    className="font-display text-xl sm:text-2xl font-medium text-[#E9ECE8]"
                  >
                    {currentEntry.english}
                  </span>
                  {currentEntry.ipa && (
                    <span dir="ltr" className="font-mono text-xs text-[#94AE9A]/85">
                      {currentEntry.ipa}
                    </span>
                  )}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#737B75]">
                  <span className="capitalize text-[#D9C892]/90">
                    {currentEntry.partOfSpeech}
                  </span>
                  {currentEntry.tags.length > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{currentEntry.tags.join(' / ')}</span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    speakEnglishWord(currentEntry.english);
                  }}
                  aria-label={`Pronounce ${currentEntry.english}`}
                  title="Listen (P)"
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-[#A4ABA5] hover:bg-white/[0.06] hover:text-[#E9ECE8] transition-colors"
                >
                  <Volume2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onEditEntry(currentEntry);
                  }}
                  aria-label={`Edit ${currentEntry.english}`}
                  title="Edit word"
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-[#A4ABA5] hover:bg-white/[0.06] hover:text-[#E9ECE8] transition-colors"
                >
                  <Pencil className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Persian Meaning Centerpiece */}
            <div className="my-auto py-6">
              <p
                dir="rtl"
                lang="fa"
                className="persian-text text-right text-2xl sm:text-3xl font-medium text-[#F1EFE8]"
              >
                {currentEntry.persian}
              </p>

              {currentEntry.example && (
                <p
                  dir="ltr"
                  className="mt-6 border-t border-white/[0.06] pt-5 text-sm sm:text-[15px] leading-relaxed text-[#B5BCB6]"
                >
                  “{currentEntry.example}”
                </p>
              )}
            </div>

            {/* Quiet SM-2 State Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-4 text-xs text-[#737B75] tabular-nums">
              <div className="flex items-center gap-2">
                <span>
                  Interval{' '}
                  <span className="font-mono text-[#A4ABA5]">
                    {currentEntry.interval > 0
                      ? formatIntervalShort(currentEntry.interval)
                      : 'New'}
                  </span>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Ease{' '}
                  <span className="font-mono text-[#A4ABA5]">
                    {currentEntry.easeFactor.toFixed(2)}
                  </span>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Streak{' '}
                  <span className="font-mono text-[#A4ABA5]">
                    {currentEntry.repetitions}
                  </span>
                </span>
              </div>
              <span className="text-[#737B75]">Tap to flip back</span>
            </div>
          </div>
        </div>
      </div>

      {/* Action Controls Below Card */}
      <div className="mt-6">
        {!isFlipped ? (
          <button
            type="button"
            onClick={handleFlip}
            className="glass-panel flex w-full items-center justify-center gap-3 rounded-2xl border-[#94AE9A]/30 bg-[#94AE9A]/[0.09] px-6 py-4 text-sm font-medium text-[#EEF1ED] hover:bg-[#94AE9A]/[0.15] hover:border-[#94AE9A]/45 transition-all duration-200"
          >
            <span>Show Meaning</span>
            <span className="font-mono text-xs text-[#A4ABA5]">Space</span>
          </button>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {RATINGS.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => handleRate(item.key)}
                className={`glass-panel flex flex-col items-center justify-center gap-1 rounded-2xl px-4 py-3.5 text-center transition-all duration-150 ${item.surfaceClass}`}
              >
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-[11px] text-[#737B75]">
                    {item.shortcut}
                  </span>
                  <span className={`text-sm font-medium ${item.accentClass}`}>
                    {item.label}
                  </span>
                </div>
                <span className="font-mono text-[11px] text-[#8E9690] tabular-nums">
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
