import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download, Moon, Plus, Sun, Upload } from 'lucide-react';
import { BackupView } from './components/BackupView';
import { DailyProgressBar } from './components/DailyProgressBar';
import { EntryModal } from './components/EntryModal';
import { StudyView } from './components/StudyView';
import { VocabularyLibrary } from './components/VocabularyLibrary';
import { createStarterDeck } from './data/starterDeck';
import {
  applyReviewRating,
  getLocalDateString,
  getMasteryStatus,
  isDueToday,
} from './lib/sm2';
import {
  buildExportPayload,
  createEntryFromForm,
  loadDailyStats,
  loadEntries,
  normalizeTags,
  parseImportJson,
  saveDailyStats,
  saveEntries,
} from './lib/storage';
import type {
  DailyStats,
  ReviewRating,
  VocabEntry,
  VocabFormInput,
} from './types/vocab';

type ActiveTab = 'study' | 'vocabulary' | 'backup';
type ThemeMode = 'dark' | 'light';

const THEME_STORAGE_KEY = 'vajeh_theme_v1';

function loadInitialTheme(): ThemeMode {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') {
      return saved;
    }
  } catch {
    // Ignore storage errors
  }
  return 'dark';
}

interface ToastMessage {
  id: number;
  text: string;
  tone: 'sage' | 'sand' | 'clay';
}

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => loadInitialTheme());
  const [entries, setEntries] = useState<VocabEntry[]>(() => loadEntries());
  const [dailyStats, setDailyStats] = useState<DailyStats>(() => loadDailyStats());
  const [activeTab, setActiveTab] = useState<ActiveTab>('study');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<VocabEntry | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const quickImportRef = useRef<HTMLInputElement>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Sync dark/light theme class on <html> and persist to localStorage
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  // Automatic offline persistence
  useEffect(() => {
    saveEntries(entries);
  }, [entries]);

  useEffect(() => {
    saveDailyStats(dailyStats);
  }, [dailyStats]);

  const showToast = useCallback(
    (text: string, tone: 'sage' | 'sand' | 'clay' = 'sage') => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({ id: Date.now(), text, tone });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 3400);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const todayStr = getLocalDateString();

  const { dueTodayCount, masteredCount, allTags } = useMemo(() => {
    let due = 0;
    let mastered = 0;
    const tagSet = new Set<string>();

    for (const entry of entries) {
      if (isDueToday(entry, todayStr)) due += 1;
      if (getMasteryStatus(entry) === 'mastered') mastered += 1;
      for (const tag of entry.tags) {
        tagSet.add(tag);
      }
    }

    return {
      dueTodayCount: due,
      masteredCount: mastered,
      allTags: Array.from(tagSet).sort((a, b) => a.localeCompare(b)),
    };
  }, [entries, todayStr]);

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleOpenAddModal = () => {
    setEditingEntry(null);
    setIsModalOpen(true);
  };

  const handleEditEntry = (entry: VocabEntry) => {
    setEditingEntry(entry);
    setIsModalOpen(true);
  };

  const handleSaveEntry = (input: VocabFormInput, editingId?: string) => {
    if (editingId) {
      const nowIso = new Date().toISOString();
      setEntries((prev) =>
        prev.map((item) =>
          item.id === editingId
            ? {
                ...item,
                english: input.english,
                persian: input.persian,
                ipa: input.ipa || undefined,
                partOfSpeech: input.partOfSpeech,
                example: input.example || undefined,
                tags: normalizeTags(input.tags),
                updatedAt: nowIso,
              }
            : item
        )
      );
      showToast(`Updated “${input.english}”.`, 'sage');
    } else {
      const created = createEntryFromForm(input);
      setEntries((prev) => [created, ...prev]);
      showToast(`Added “${created.english}” to your deck.`, 'sage');
    }
  };

  const handleDeleteEntry = (id: string) => {
    const removed = entries.find((e) => e.id === id);
    setEntries((prev) => prev.filter((item) => item.id !== id));
    if (removed) {
      showToast(`Deleted “${removed.english}”.`, 'sand');
    }
  };

  const handleResetProgress = (id: string) => {
    const today = getLocalDateString();
    const nowIso = new Date().toISOString();
    setEntries((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              repetitions: 0,
              easeFactor: 2.5,
              interval: 0,
              nextReviewDate: today,
              lastReviewedAt: null,
              updatedAt: nowIso,
            }
          : item
      )
    );
    showToast('Review schedule reset to due today.', 'sand');
  };

  const handleRateEntry = useCallback(
    (entryId: string, rating: ReviewRating, practiceOnly: boolean) => {
      if (practiceOnly) return;

      const now = new Date();
      const currentToday = getLocalDateString(now);

      setEntries((prev) =>
        prev.map((item) => {
          if (item.id !== entryId) return item;
          return applyReviewRating(item, rating, now).updated;
        })
      );

      setDailyStats((prev) => {
        const base =
          prev.date === currentToday
            ? prev
            : {
                date: currentToday,
                reviewedCount: 0,
                againCount: 0,
                goodOrEasyCount: 0,
              };

        return {
          ...base,
          reviewedCount: base.reviewedCount + 1,
          againCount: base.againCount + (rating === 'again' ? 1 : 0),
          goodOrEasyCount:
            base.goodOrEasyCount +
            (rating === 'good' || rating === 'easy' ? 1 : 0),
        };
      });
    },
    []
  );

  const handleImportEntries = (
    imported: VocabEntry[],
    mode: 'merge' | 'replace'
  ) => {
    if (mode === 'replace') {
      setEntries(imported);
      return;
    }

    setEntries((prev) => {
      const byId = new Map<string, VocabEntry>();
      const byEnglish = new Map<string, string>();

      for (const item of prev) {
        byId.set(item.id, item);
        byEnglish.set(item.english.toLowerCase(), item.id);
      }

      for (const incoming of imported) {
        const existingIdByWord = byEnglish.get(incoming.english.toLowerCase());
        if (byId.has(incoming.id)) {
          byId.set(incoming.id, incoming);
        } else if (existingIdByWord) {
          byId.set(existingIdByWord, { ...incoming, id: existingIdByWord });
        } else {
          byId.set(incoming.id, incoming);
          byEnglish.set(incoming.english.toLowerCase(), incoming.id);
        }
      }

      return Array.from(byId.values());
    });
  };

  const handleRestoreStarterDeck = () => {
    const starter = createStarterDeck();
    handleImportEntries(starter, 'merge');
    showToast('Sample English–Persian words merged into your deck.', 'sage');
  };

  const handleQuickExport = () => {
    const payload = buildExportPayload(entries, dailyStats);
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `vajeh-vocabulary-${getLocalDateString()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`Exported ${entries.length} words to JSON.`, 'sage');
  };

  const handleQuickImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const { entries: imported } = parseImportJson(text);
      handleImportEntries(imported, 'merge');
      showToast(`Imported ${imported.length} words into your deck.`, 'sage');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Invalid JSON backup file.',
        'clay'
      );
    }
  };

  const navItems: { id: ActiveTab; label: string }[] = [
    { id: 'study', label: 'Study' },
    { id: 'vocabulary', label: 'Vocabulary' },
    { id: 'backup', label: 'Backup' },
  ];

  return (
    <div className="min-h-screen flex flex-col text-[var(--ink-primary)]">
      {/* Top Bar */}
      <header className="glass-topbar sticky top-0 z-30">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 sm:gap-8 px-5 py-3.5 sm:px-8">
          {/* Zone 1: Single-element brand wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('study')}
            className="font-display text-xl font-medium tracking-tight text-[var(--ink-display)] whitespace-nowrap shrink-0 hover:text-[var(--sage)] transition-colors"
          >
            Vajeh
          </button>

          {/* Zone 2: Clean single-line text navigation links */}
          <nav
            aria-label="Primary navigation"
            className="flex items-center gap-5 sm:gap-8 text-sm font-medium"
          >
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative py-1 whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'text-[var(--ink-display)]'
                      : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-1 h-0.5 rounded-full bg-[var(--sage-fill)]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Theme Switcher + Primary Add Word Action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={
                theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'
              }
              title={
                theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'
              }
              className="btn-tactile flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--divider)] bg-[var(--subtle-bg)] text-[var(--ink-secondary)] hover:bg-[var(--subtle-bg-hover)] hover:text-[var(--ink-display)]"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-[var(--sand)]" />
              ) : (
                <Moon className="h-4 w-4 text-[var(--sage)]" />
              )}
            </button>

            <button
              type="button"
              onClick={handleOpenAddModal}
              className="btn-tactile inline-flex items-center gap-1.5 rounded-xl border border-[var(--sage-border)] bg-[var(--sage-soft)] px-3.5 py-2 text-xs font-medium text-[var(--sage-ink)] hover:bg-[var(--sage-soft-hover)] whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5 text-[var(--sage)]" />
              <span>Add Word</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Canvas */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-7 sm:px-8 sm:py-10 space-y-8">
        <DailyProgressBar
          dueTodayCount={dueTodayCount}
          reviewedTodayCount={
            dailyStats.date === todayStr ? dailyStats.reviewedCount : 0
          }
          masteredCount={masteredCount}
          totalCount={entries.length}
        />

        {activeTab === 'study' && (
          <StudyView
            entries={entries}
            reviewedTodayCount={
              dailyStats.date === todayStr ? dailyStats.reviewedCount : 0
            }
            isModalOpen={isModalOpen}
            onRateEntry={handleRateEntry}
            onEditEntry={handleEditEntry}
            onOpenAddModal={handleOpenAddModal}
            onNavigateLibrary={() => setActiveTab('vocabulary')}
          />
        )}

        {activeTab === 'vocabulary' && (
          <VocabularyLibrary
            entries={entries}
            onEditEntry={handleEditEntry}
            onDeleteEntry={handleDeleteEntry}
            onResetProgress={handleResetProgress}
            onOpenAddModal={handleOpenAddModal}
          />
        )}

        {activeTab === 'backup' && (
          <BackupView
            entries={entries}
            dailyStats={dailyStats}
            onImportEntries={handleImportEntries}
            onRestoreStarterDeck={handleRestoreStarterDeck}
            onNotify={showToast}
          />
        )}
      </main>

      {/* Quiet Footer with Quick Offline JSON Actions */}
      <footer className="border-t border-[var(--divider)] mt-auto">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-5 py-5 sm:px-8 text-xs text-[var(--ink-muted)]">
          <span>Saved locally in your browser · Works completely offline</span>

          <div className="flex items-center gap-4">
            <input
              ref={quickImportRef}
              type="file"
              accept=".json,application/json"
              onChange={handleQuickImport}
              className="sr-only"
              aria-label="Quick import JSON"
            />
            <button
              type="button"
              onClick={() => quickImportRef.current?.click()}
              className="inline-flex items-center gap-1.5 text-[var(--ink-secondary)] hover:text-[var(--sand)] transition-colors whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Import JSON</span>
            </button>
            <span aria-hidden="true" className="text-[var(--divider-strong)]">·</span>
            <button
              type="button"
              onClick={handleQuickExport}
              disabled={entries.length === 0}
              className="inline-flex items-center gap-1.5 text-[var(--ink-secondary)] hover:text-[var(--sage)] disabled:opacity-40 transition-colors whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export JSON</span>
            </button>
          </div>
        </div>
      </footer>

      {/* Add / Edit Modal */}
      <EntryModal
        isOpen={isModalOpen}
        editingEntry={editingEntry}
        existingTags={allTags}
        onClose={() => {
          setIsModalOpen(false);
          setEditingEntry(null);
        }}
        onSave={handleSaveEntry}
      />

      {/* Gentle Floating Feedback Toast */}
      {toast && (
        <div
          key={toast.id}
          role="status"
          aria-live="polite"
          className="animate-toast-in fixed bottom-6 right-6 z-50 max-w-sm"
        >
          <div
            className={`modal-surface rounded-2xl px-4 py-3 text-xs font-medium ${
              toast.tone === 'sage'
                ? 'border-[var(--sage-border)] text-[var(--sage-ink)]'
                : toast.tone === 'sand'
                  ? 'border-[var(--sand-border)] text-[var(--sand-ink)]'
                  : 'border-[var(--clay-border)] text-[var(--clay-ink)]'
            }`}
          >
            {toast.text}
          </div>
        </div>
      )}
    </div>
  );
}
