import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Download,
  Layers,
  Moon,
  Plus,
  Settings,
  Sun,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { DailyProgressBar } from './components/DailyProgressBar';
import { EntryModal } from './components/EntryModal';
import { SettingsView } from './components/SettingsView';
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
  loadSoundPreference,
  playUnmutePip,
  saveSoundPreference,
  unlockAudioContext,
} from './lib/sounds';
import {
  buildExportPayload,
  createEntryFromForm,
  loadDailyStats,
  loadEntries,
  loadReviewHistory,
  loadShufflePreference,
  normalizeTags,
  parseImportJson,
  saveDailyStats,
  saveEntries,
  saveReviewHistory,
  saveShufflePreference,
} from './lib/storage';
import type {
  DailyHistoryPoint,
  DailyStats,
  ReviewRating,
  VocabEntry,
  VocabFormInput,
} from './types/vocab';

type ActiveTab = 'study' | 'vocabulary' | 'settings';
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
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() =>
    loadSoundPreference()
  );
  const [shuffleEnabled, setShuffleEnabled] = useState<boolean>(() =>
    loadShufflePreference()
  );
  const [entries, setEntries] = useState<VocabEntry[]>(() => loadEntries());
  const [dailyStats, setDailyStats] = useState<DailyStats>(() =>
    loadDailyStats()
  );
  const [reviewHistory, setReviewHistory] = useState<DailyHistoryPoint[]>(() =>
    loadReviewHistory(loadEntries())
  );
  const [activeTab, setActiveTab] = useState<ActiveTab>('study');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<VocabEntry | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const quickImportRef = useRef<HTMLInputElement>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Sync dark/light theme class on <html>, update mobile theme-color meta, and persist
  useEffect(() => {
    const root = document.documentElement;
    const themeColorMeta = document.getElementById('theme-color-meta');
    if (theme === 'dark') {
      root.classList.add('dark');
      themeColorMeta?.setAttribute('content', '#111312');
    } else {
      root.classList.remove('dark');
      themeColorMeta?.setAttribute('content', '#F9F7F0');
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  // Persist sound & shuffle preferences
  useEffect(() => {
    saveSoundPreference(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    saveShufflePreference(shuffleEnabled);
  }, [shuffleEnabled]);

  // Unlock Web Audio API cleanly on first user interaction (tap / click / keypress)
  useEffect(() => {
    const handleFirstGesture = () => {
      unlockAudioContext();
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
    };
    window.addEventListener('pointerdown', handleFirstGesture, { passive: true });
    window.addEventListener('keydown', handleFirstGesture, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
    };
  }, []);

  // Automatic offline persistence
  useEffect(() => {
    saveEntries(entries);
  }, [entries]);

  useEffect(() => {
    saveDailyStats(dailyStats);
  }, [dailyStats]);

  useEffect(() => {
    saveReviewHistory(reviewHistory);
  }, [reviewHistory]);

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

  const reviewedTodayCount =
    dailyStats.date === todayStr ? dailyStats.reviewedCount : 0;

  // Keep today's analytics point continuously synced with live reviews and mastery
  useEffect(() => {
    setReviewHistory((prev) => {
      const existing = prev.find((p) => p.date === todayStr);
      if (
        existing &&
        existing.reviewed === reviewedTodayCount &&
        existing.mastered === masteredCount
      ) {
        return prev;
      }
      const next = prev.filter((p) => p.date !== todayStr);
      next.push({
        date: todayStr,
        reviewed: reviewedTodayCount,
        mastered: masteredCount,
      });
      next.sort((a, b) => a.date.localeCompare(b.date));
      return next.slice(-90);
    });
  }, [todayStr, reviewedTodayCount, masteredCount]);

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleToggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      if (next) {
        unlockAudioContext();
        playUnmutePip();
      }
      return next;
    });
  };

  const handleToggleShuffle = () => {
    setShuffleEnabled((prev) => !prev);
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
    mode: 'merge' | 'replace',
    importedHistory?: DailyHistoryPoint[]
  ) => {
    if (mode === 'replace') {
      setEntries(imported);
      if (importedHistory && importedHistory.length > 0) {
        setReviewHistory(importedHistory);
      }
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

    if (importedHistory && importedHistory.length > 0) {
      setReviewHistory((prev) => {
        const merged = new Map<string, DailyHistoryPoint>();
        for (const pt of prev) merged.set(pt.date, pt);
        for (const pt of importedHistory) {
          const existing = merged.get(pt.date);
          if (!existing) {
            merged.set(pt.date, pt);
          } else {
            merged.set(pt.date, {
              date: pt.date,
              reviewed: Math.max(existing.reviewed, pt.reviewed),
              mastered: Math.max(existing.mastered, pt.mastered),
            });
          }
        }
        return Array.from(merged.values())
          .sort((a, b) => a.date.localeCompare(b.date))
          .slice(-90);
      });
    }
  };

  const handleRestoreStarterDeck = () => {
    const starter = createStarterDeck();
    handleImportEntries(starter, 'merge');
    showToast('Sample English–Persian words merged into your deck.', 'sage');
  };

  const handleQuickExport = () => {
    const payload = buildExportPayload(entries, dailyStats, reviewHistory);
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
      const { entries: imported, reviewHistory: importedHistory } =
        parseImportJson(text);
      handleImportEntries(imported, 'merge', importedHistory);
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
    { id: 'settings', label: 'Settings' },
  ];

  return (
    <div className="min-h-[100dvh] flex flex-col text-[var(--ink-primary)]">
      {/* Sticky Top Bar (compact on mobile with notch safe-area; full 3-zone on desktop) */}
      <header className="glass-topbar sticky top-0 z-30 pt-safe px-safe">
        <div className="mx-auto flex h-14 sm:h-16 max-w-5xl items-center justify-between gap-4 sm:gap-8 px-4 sm:px-8">
          {/* Zone 1: Brand wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('study')}
            className="font-display text-xl font-medium tracking-tight text-[var(--ink-display)] whitespace-nowrap shrink-0 hover:text-[var(--sage)] transition-colors"
          >
            Vajeh
          </button>

          {/* Zone 2: Desktop single-line text navigation links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-8 text-sm font-medium"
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

          {/* Zone 3: Sound Mute + Theme Switcher + Desktop Add Word CTA */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleSound}
              aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
              aria-pressed={soundEnabled}
              title={soundEnabled ? 'Sound effects on' : 'Sound effects muted'}
              className="btn-tactile flex h-11 w-11 md:h-9 md:w-9 items-center justify-center rounded-xl border border-[var(--divider)] bg-[var(--subtle-bg)] text-[var(--ink-secondary)] hover:bg-[var(--subtle-bg-hover)] hover:text-[var(--ink-display)]"
            >
              {soundEnabled ? (
                <Volume2 className="h-[18px] w-[18px] md:h-4 md:w-4 text-[var(--sage)]" />
              ) : (
                <VolumeX className="h-[18px] w-[18px] md:h-4 md:w-4 text-[var(--ink-muted)]" />
              )}
            </button>

            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={
                theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'
              }
              title={
                theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'
              }
              className="btn-tactile flex h-11 w-11 md:h-9 md:w-9 items-center justify-center rounded-xl border border-[var(--divider)] bg-[var(--subtle-bg)] text-[var(--ink-secondary)] hover:bg-[var(--subtle-bg-hover)] hover:text-[var(--ink-display)]"
            >
              {theme === 'dark' ? (
                <Sun className="h-[18px] w-[18px] md:h-4 md:w-4 text-[var(--sand)]" />
              ) : (
                <Moon className="h-[18px] w-[18px] md:h-4 md:w-4 text-[var(--sage)]" />
              )}
            </button>

            <button
              type="button"
              onClick={handleOpenAddModal}
              className="btn-tactile hidden md:inline-flex items-center gap-1.5 rounded-xl border border-[var(--sage-border)] bg-[var(--sage-soft)] px-3.5 py-2 text-xs font-medium text-[var(--sage-ink)] hover:bg-[var(--sage-soft-hover)] whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5 text-[var(--sage)]" />
              <span>Add Word</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Canvas (clears mobile bottom tab bar cleanly) */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-5 pb-24 sm:px-8 sm:pt-8 md:pb-10 px-safe space-y-5 sm:space-y-8">
        <DailyProgressBar
          dueTodayCount={dueTodayCount}
          reviewedTodayCount={reviewedTodayCount}
          masteredCount={masteredCount}
          totalCount={entries.length}
        />

        {activeTab === 'study' && (
          <StudyView
            entries={entries}
            reviewedTodayCount={reviewedTodayCount}
            isModalOpen={isModalOpen}
            soundEnabled={soundEnabled}
            shuffleEnabled={shuffleEnabled}
            onToggleShuffle={handleToggleShuffle}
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

        {activeTab === 'settings' && (
          <SettingsView
            entries={entries}
            dailyStats={dailyStats}
            reviewHistory={reviewHistory}
            reviewedTodayCount={reviewedTodayCount}
            masteredCount={masteredCount}
            theme={theme}
            soundEnabled={soundEnabled}
            shuffleEnabled={shuffleEnabled}
            onToggleTheme={handleToggleTheme}
            onToggleSound={handleToggleSound}
            onToggleShuffle={handleToggleShuffle}
            onImportEntries={handleImportEntries}
            onRestoreStarterDeck={handleRestoreStarterDeck}
            onNotify={showToast}
          />
        )}
      </main>

      {/* Quiet Desktop Footer with Quick Offline JSON Actions */}
      <footer className="hidden md:block border-t border-[var(--divider)] mt-auto">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-8 py-5 text-xs text-[var(--ink-muted)]">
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

      {/* Mobile Fixed Bottom Tab Bar (Thumb-Zone Ergonomics + Safe Area) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 glass-bottombar pb-safe px-safe"
      >
        <div className="grid grid-cols-4 items-center h-14 max-w-lg mx-auto px-1">
          <button
            type="button"
            onClick={() => setActiveTab('study')}
            aria-current={activeTab === 'study' ? 'page' : undefined}
            className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl transition-colors ${
              activeTab === 'study'
                ? 'text-[var(--sage)]'
                : 'text-[var(--ink-secondary)]'
            }`}
          >
            <div className="relative flex items-center justify-center">
              <Layers className="h-5 w-5" />
              {dueTodayCount > 0 && (
                <span className="ml-1 font-mono text-[10px] font-medium tabular-nums text-[var(--sand)]">
                  {dueTodayCount}
                </span>
              )}
            </div>
            <span className="text-[11px] font-medium leading-none">Review</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('vocabulary')}
            aria-current={activeTab === 'vocabulary' ? 'page' : undefined}
            className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl transition-colors ${
              activeTab === 'vocabulary'
                ? 'text-[var(--sage)]'
                : 'text-[var(--ink-secondary)]'
            }`}
          >
            <BookOpen className="h-5 w-5" />
            <span className="text-[11px] font-medium leading-none">Word List</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            aria-current={activeTab === 'settings' ? 'page' : undefined}
            className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl transition-colors ${
              activeTab === 'settings'
                ? 'text-[var(--sage)]'
                : 'text-[var(--ink-secondary)]'
            }`}
          >
            <Settings className="h-5 w-5" />
            <span className="text-[11px] font-medium leading-none">Settings</span>
          </button>

          <button
            type="button"
            onClick={handleOpenAddModal}
            className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl text-[var(--sage)] active:scale-95 transition-transform"
          >
            <Plus className="h-5 w-5" />
            <span className="text-[11px] font-medium leading-none">Add Word</span>
          </button>
        </div>
      </nav>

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

      {/* Gentle Floating Feedback Toast (positioned above mobile bottom bar) */}
      {toast && (
        <div
          key={toast.id}
          role="status"
          aria-live="polite"
          className="animate-toast-in fixed bottom-20 left-4 right-4 sm:left-auto sm:right-6 md:bottom-6 z-50 sm:max-w-sm"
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
