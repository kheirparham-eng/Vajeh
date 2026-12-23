import { createStarterDeck } from '../data/starterDeck';
import { getLocalDateString } from './sm2';
import {
  PARTS_OF_SPEECH,
  type DailyStats,
  type PartOfSpeech,
  type VocabBackupPayload,
  type VocabEntry,
  type VocabFormInput,
} from '../types/vocab';

const ENTRIES_STORAGE_KEY = 'vajeh_vocab_entries_v1';
const STATS_STORAGE_KEY = 'vajeh_daily_stats_v1';

const VALID_POS = new Set<string>(PARTS_OF_SPEECH.map((p) => p.value));

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `w-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function createEntryFromForm(input: VocabFormInput): VocabEntry {
  const nowIso = new Date().toISOString();
  const today = getLocalDateString();
  return {
    id: generateId(),
    english: input.english.trim(),
    persian: input.persian.trim(),
    ipa: input.ipa.trim() || undefined,
    partOfSpeech: input.partOfSpeech,
    example: input.example.trim() || undefined,
    tags: normalizeTags(input.tags),
    repetitions: 0,
    easeFactor: 2.5,
    interval: 0,
    nextReviewDate: today,
    lastReviewedAt: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function normalizeTags(tags: string[]): string[] {
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const raw of tags) {
    const t = raw.trim().toLowerCase();
    if (t && !seen.has(t)) {
      seen.add(t);
      cleaned.push(t);
    }
  }
  return cleaned;
}

export function loadEntries(): VocabEntry[] {
  try {
    const raw = window.localStorage.getItem(ENTRIES_STORAGE_KEY);
    if (!raw) {
      const starter = createStarterDeck();
      saveEntries(starter);
      return starter;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return createStarterDeck();
    }
    return parsed.map(sanitizeEntry).filter((item): item is VocabEntry => item !== null);
  } catch {
    return createStarterDeck();
  }
}

export function saveEntries(entries: VocabEntry[]): void {
  try {
    window.localStorage.setItem(ENTRIES_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage quota errors silently in restricted private browsing modes
  }
}

export function loadDailyStats(): DailyStats {
  const today = getLocalDateString();
  const empty: DailyStats = {
    date: today,
    reviewedCount: 0,
    againCount: 0,
    goodOrEasyCount: 0,
  };

  try {
    const raw = window.localStorage.getItem(STATS_STORAGE_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<DailyStats>;
    if (parsed.date !== today) {
      return empty;
    }
    return {
      date: today,
      reviewedCount: typeof parsed.reviewedCount === 'number' ? parsed.reviewedCount : 0,
      againCount: typeof parsed.againCount === 'number' ? parsed.againCount : 0,
      goodOrEasyCount: typeof parsed.goodOrEasyCount === 'number' ? parsed.goodOrEasyCount : 0,
    };
  } catch {
    return empty;
  }
}

export function saveDailyStats(stats: DailyStats): void {
  try {
    window.localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage errors
  }
}

function isDateYmd(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function sanitizeEntry(raw: unknown): VocabEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  const english = typeof obj.english === 'string' ? obj.english.trim() : '';
  const persian = typeof obj.persian === 'string' ? obj.persian.trim() : '';
  if (!english || !persian) return null;

  const today = getLocalDateString();
  const nowIso = new Date().toISOString();

  const rawPos = typeof obj.partOfSpeech === 'string' ? obj.partOfSpeech.toLowerCase() : 'noun';
  const partOfSpeech: PartOfSpeech = VALID_POS.has(rawPos) ? (rawPos as PartOfSpeech) : 'other';

  const rawTags = Array.isArray(obj.tags)
    ? obj.tags.filter((t): t is string => typeof t === 'string')
    : typeof obj.tags === 'string'
      ? obj.tags.split(',')
      : [];

  return {
    id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : generateId(),
    english,
    persian,
    ipa: typeof obj.ipa === 'string' && obj.ipa.trim() ? obj.ipa.trim() : undefined,
    partOfSpeech,
    example: typeof obj.example === 'string' && obj.example.trim() ? obj.example.trim() : undefined,
    tags: normalizeTags(rawTags),
    repetitions:
      typeof obj.repetitions === 'number' && Number.isFinite(obj.repetitions) && obj.repetitions >= 0
        ? Math.floor(obj.repetitions)
        : 0,
    easeFactor:
      typeof obj.easeFactor === 'number' && Number.isFinite(obj.easeFactor)
        ? Math.max(1.3, Number(obj.easeFactor.toFixed(2)))
        : 2.5,
    interval:
      typeof obj.interval === 'number' && Number.isFinite(obj.interval) && obj.interval >= 0
        ? Math.round(obj.interval)
        : 0,
    nextReviewDate: isDateYmd(obj.nextReviewDate) ? obj.nextReviewDate : today,
    lastReviewedAt: typeof obj.lastReviewedAt === 'string' ? obj.lastReviewedAt : null,
    createdAt: typeof obj.createdAt === 'string' ? obj.createdAt : nowIso,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : nowIso,
  };
}

export function buildExportPayload(entries: VocabEntry[], dailyStats: DailyStats): VocabBackupPayload {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    entries,
    dailyStats,
  };
}

export function parseImportJson(jsonText: string): { entries: VocabEntry[]; skipped: number } {
  const parsed = JSON.parse(jsonText) as unknown;
  let rawArray: unknown[];

  if (Array.isArray(parsed)) {
    rawArray = parsed;
  } else if (
    parsed &&
    typeof parsed === 'object' &&
    Array.isArray((parsed as Record<string, unknown>).entries)
  ) {
    rawArray = (parsed as { entries: unknown[] }).entries;
  } else {
    throw new Error('JSON must contain an array of words or a Vajeh backup object.');
  }

  const entries: VocabEntry[] = [];
  let skipped = 0;

  for (const item of rawArray) {
    const clean = sanitizeEntry(item);
    if (clean) {
      entries.push(clean);
    } else {
      skipped += 1;
    }
  }

  if (entries.length === 0) {
    throw new Error('No valid vocabulary entries were found in this file.');
  }

  return { entries, skipped };
}

export function speakEnglishWord(text: string): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return false;
  }
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.rate = 0.92;
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}
