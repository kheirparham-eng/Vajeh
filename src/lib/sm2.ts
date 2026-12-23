import type { MasteryStatus, ReviewRating, VocabEntry } from '../types/vocab';

/**
 * Returns local calendar date string YYYY-MM-DD for consistent offline day boundaries.
 */
export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysToLocalDate(baseDateStr: string, days: number): string {
  const [y, m, d] = baseDateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return getLocalDateString(dt);
}

export function diffDaysFromToday(targetDateStr: string, todayStr: string = getLocalDateString()): number {
  const [ty, tm, td] = targetDateStr.split('-').map(Number);
  const [ny, nm, nd] = todayStr.split('-').map(Number);
  const targetUtc = Date.UTC(ty, tm - 1, td);
  const todayUtc = Date.UTC(ny, nm - 1, nd);
  return Math.round((targetUtc - todayUtc) / 86_400_000);
}

export function getMasteryStatus(entry: VocabEntry): MasteryStatus {
  if (entry.repetitions === 0 && !entry.lastReviewedAt) {
    return 'new';
  }
  if (entry.repetitions >= 3 && entry.interval >= 14) {
    return 'mastered';
  }
  return 'learning';
}

export function isDueToday(entry: VocabEntry, todayStr: string = getLocalDateString()): boolean {
  return diffDaysFromToday(entry.nextReviewDate, todayStr) <= 0;
}

export function isOverdue(entry: VocabEntry, todayStr: string = getLocalDateString()): boolean {
  return diffDaysFromToday(entry.nextReviewDate, todayStr) < 0;
}

export function formatDueLabel(entry: VocabEntry, todayStr: string = getLocalDateString()): string {
  const diff = diffDaysFromToday(entry.nextReviewDate, todayStr);
  if (diff < -1) return `${Math.abs(diff)}d overdue`;
  if (diff === -1) return '1d overdue';
  if (diff === 0) return 'Due today';
  if (diff === 1) return 'Tomorrow';
  if (diff < 30) return `In ${diff}d`;
  const months = Math.round(diff / 30);
  return months === 1 ? 'In 1 mo' : `In ${months} mo`;
}

export function formatIntervalShort(days: number): string {
  if (days <= 0) return 'Today';
  if (days === 1) return '1 day';
  if (days < 14) return `${days} days`;
  if (days < 30) {
    const weeks = Math.round(days / 7);
    return weeks === 1 ? '1 wk' : `${weeks} wks`;
  }
  if (days < 365) {
    const months = Math.round((days / 30) * 10) / 10;
    return months === 1 ? '1 mo' : `${months} mo`;
  }
  const years = Math.round((days / 365) * 10) / 10;
  return years === 1 ? '1 yr' : `${years} yrs`;
}

export interface Sm2Outcome {
  repetitions: number;
  easeFactor: number;
  interval: number;
  nextReviewDate: string;
  requeueInSession: boolean;
  previewLabel: string;
}

/**
 * Clean SM-2 algorithm mapped to 4 ergonomic review grades:
 * 1 = Again (quality 1) -> reset repetitions, re-queue in current session
 * 2 = Hard  (quality 3) -> gentle interval bump, slightly lower ease factor
 * 3 = Good  (quality 4) -> classic SM-2 progression (1d -> 6d -> interval * EF)
 * 4 = Easy  (quality 5) -> accelerated interval + higher ease factor
 */
export function computeSm2Outcome(
  entry: Pick<VocabEntry, 'repetitions' | 'easeFactor' | 'interval'>,
  rating: ReviewRating,
  todayStr: string = getLocalDateString()
): Sm2Outcome {
  const MIN_EF = 1.3;
  const currentEf = Math.max(MIN_EF, entry.easeFactor || 2.5);
  const currentReps = entry.repetitions || 0;
  const currentInterval = entry.interval || 0;

  if (rating === 'again') {
    const nextEf = Math.max(MIN_EF, Number((currentEf - 0.2).toFixed(2)));
    return {
      repetitions: 0,
      easeFactor: nextEf,
      interval: 0,
      nextReviewDate: todayStr,
      requeueInSession: true,
      previewLabel: 'Again soon',
    };
  }

  if (rating === 'hard') {
    const nextEf = Math.max(MIN_EF, Number((currentEf - 0.15).toFixed(2)));
    const nextInterval =
      currentReps === 0
        ? 1
        : currentReps === 1
          ? 3
          : Math.max(currentInterval + 1, Math.round(currentInterval * 1.2));
    return {
      repetitions: Math.max(1, currentReps),
      easeFactor: nextEf,
      interval: nextInterval,
      nextReviewDate: addDaysToLocalDate(todayStr, nextInterval),
      requeueInSession: false,
      previewLabel: formatIntervalShort(nextInterval),
    };
  }

  if (rating === 'good') {
    let nextInterval: number;
    if (currentReps === 0) {
      nextInterval = 1;
    } else if (currentReps === 1) {
      nextInterval = 6;
    } else {
      nextInterval = Math.max(currentInterval + 1, Math.round(currentInterval * currentEf));
    }
    return {
      repetitions: currentReps + 1,
      easeFactor: Number(currentEf.toFixed(2)),
      interval: nextInterval,
      nextReviewDate: addDaysToLocalDate(todayStr, nextInterval),
      requeueInSession: false,
      previewLabel: formatIntervalShort(nextInterval),
    };
  }

  // Easy (quality 5)
  const nextEf = Number((currentEf + 0.15).toFixed(2));
  let nextInterval: number;
  if (currentReps === 0) {
    nextInterval = 4;
  } else if (currentReps === 1) {
    nextInterval = 9;
  } else {
    nextInterval = Math.max(
      currentInterval + 2,
      Math.round(currentInterval * nextEf * 1.3)
    );
  }

  return {
    repetitions: currentReps + 1,
    easeFactor: nextEf,
    interval: nextInterval,
    nextReviewDate: addDaysToLocalDate(todayStr, nextInterval),
    requeueInSession: false,
    previewLabel: formatIntervalShort(nextInterval),
  };
}

export function applyReviewRating(
  entry: VocabEntry,
  rating: ReviewRating,
  now: Date = new Date()
): { updated: VocabEntry; requeueInSession: boolean } {
  const todayStr = getLocalDateString(now);
  const outcome = computeSm2Outcome(entry, rating, todayStr);
  const nowIso = now.toISOString();

  return {
    updated: {
      ...entry,
      repetitions: outcome.repetitions,
      easeFactor: outcome.easeFactor,
      interval: outcome.interval,
      nextReviewDate: outcome.nextReviewDate,
      lastReviewedAt: nowIso,
      updatedAt: nowIso,
    },
    requeueInSession: outcome.requeueInSession,
  };
}
