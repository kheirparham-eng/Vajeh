export type PartOfSpeech =
  | 'noun'
  | 'verb'
  | 'adjective'
  | 'adverb'
  | 'phrase'
  | 'idiom'
  | 'preposition'
  | 'other';

export type MasteryStatus = 'new' | 'learning' | 'mastered';

export type ReviewRating = 'again' | 'hard' | 'good' | 'easy';

export type DueFilter = 'all' | 'due' | 'overdue' | 'upcoming';

export type SortOption = 'due' | 'alphabetical' | 'newest' | 'mastery';

export interface VocabEntry {
  id: string;
  english: string;
  persian: string;
  ipa?: string;
  partOfSpeech: PartOfSpeech;
  example?: string;
  tags: string[];
  // SM-2 spaced repetition state
  repetitions: number;
  easeFactor: number;
  interval: number; // days
  nextReviewDate: string; // YYYY-MM-DD local date
  lastReviewedAt: string | null; // ISO timestamp
  createdAt: string; // ISO timestamp
  updatedAt: string; // ISO timestamp
}

export interface VocabFormInput {
  english: string;
  persian: string;
  ipa: string;
  partOfSpeech: PartOfSpeech;
  example: string;
  tags: string[];
}

export interface DailyStats {
  date: string; // YYYY-MM-DD local date
  reviewedCount: number;
  againCount: number;
  goodOrEasyCount: number;
}

export interface DailyHistoryPoint {
  date: string; // YYYY-MM-DD local date
  reviewed: number;
  mastered: number;
}

export interface VocabBackupPayload {
  version: 1;
  exportedAt: string;
  entries: VocabEntry[];
  dailyStats?: DailyStats;
  reviewHistory?: DailyHistoryPoint[];
}

export const PARTS_OF_SPEECH: { value: PartOfSpeech; label: string }[] = [
  { value: 'noun', label: 'Noun' },
  { value: 'verb', label: 'Verb' },
  { value: 'adjective', label: 'Adjective' },
  { value: 'adverb', label: 'Adverb' },
  { value: 'phrase', label: 'Phrase' },
  { value: 'idiom', label: 'Idiom' },
  { value: 'preposition', label: 'Preposition' },
  { value: 'other', label: 'Other' },
];
