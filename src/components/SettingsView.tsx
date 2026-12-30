import React, { useRef, useState } from 'react';
import {
  Download,
  Moon,
  RotateCcw,
  Shuffle,
  Smartphone,
  Sun,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { buildExportPayload, parseImportJson } from '../lib/storage';
import { getLocalDateString } from '../lib/sm2';
import type {
  DailyHistoryPoint,
  DailyStats,
  VocabEntry,
} from '../types/vocab';
import { ProgressAnalyticsChart } from './ProgressAnalyticsChart';

interface SettingsViewProps {
  entries: VocabEntry[];
  dailyStats: DailyStats;
  reviewHistory: DailyHistoryPoint[];
  reviewedTodayCount: number;
  masteredCount: number;
  theme: 'dark' | 'light';
  soundEnabled: boolean;
  shuffleEnabled: boolean;
  onToggleTheme: () => void;
  onToggleSound: () => void;
  onToggleShuffle: () => void;
  onImportEntries: (
    entries: VocabEntry[],
    mode: 'merge' | 'replace',
    importedHistory?: DailyHistoryPoint[]
  ) => void;
  onRestoreStarterDeck: () => void;
  onNotify: (message: string, tone?: 'sage' | 'sand' | 'clay') => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  entries,
  dailyStats,
  reviewHistory,
  reviewedTodayCount,
  masteredCount,
  theme,
  soundEnabled,
  shuffleEnabled,
  onToggleTheme,
  onToggleSound,
  onToggleShuffle,
  onImportEntries,
  onRestoreStarterDeck,
  onNotify,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [importError, setImportError] = useState<string | null>(null);
  const [confirmResetStarter, setConfirmResetStarter] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  const { isInstallable, isInstalled, isIOS, promptInstall } = usePWAInstall();

  const storageBytes = new Blob([
    JSON.stringify({ entries, dailyStats, reviewHistory }),
  ]).size;
  const storageKb = Math.max(1, Math.round(storageBytes / 1024));

  const handleExport = () => {
    const payload = buildExportPayload(entries, dailyStats, reviewHistory);
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `vajeh-vocabulary-${getLocalDateString()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify(`Exported ${entries.length} words to JSON.`, 'sage');
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setImportError(null);
    try {
      const text = await file.text();
      const {
        entries: imported,
        skipped,
        reviewHistory: importedHistory,
      } = parseImportJson(text);
      onImportEntries(imported, importMode, importedHistory);
      const skippedText = skipped > 0 ? ` (${skipped} invalid skipped)` : '';
      onNotify(
        importMode === 'replace'
          ? `Replaced deck with ${imported.length} imported words${skippedText}.`
          : `Imported ${imported.length} words into your deck${skippedText}.`,
        'sage'
      );
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Could not parse JSON file. Please select a valid backup.';
      setImportError(msg);
      onNotify('Import failed. Please check the JSON format.', 'clay');
    }
  };

  const handleInstallClick = async () => {
    if (isInstallable) {
      const accepted = await promptInstall();
      if (accepted) {
        onNotify('Vajeh added to your home screen.', 'sage');
      }
      return;
    }
    setShowIOSGuide((prev) => !prev);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5 sm:space-y-6 animate-view-fade">
      {/* Recharts Visual Analytics */}
      <ProgressAnalyticsChart
        history={reviewHistory}
        reviewedTodayCount={reviewedTodayCount}
        masteredCount={masteredCount}
      />

      {/* Study & Display Preferences */}
      <section className="glass-panel rounded-2xl divide-y divide-[var(--divider)] overflow-hidden">
        <div className="px-5 py-4 sm:px-8 sm:py-5">
          <h2 className="font-display text-lg sm:text-xl font-medium tracking-tight text-[var(--ink-display)]">
            Preferences
          </h2>
        </div>

        {/* Random Study Order */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <div className="min-w-0">
            <p className="text-sm font-medium text-[var(--ink-display)]">
              Random study order
            </p>
            <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
              Shuffle flashcards instead of reviewing strictly by oldest due date.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={shuffleEnabled}
            onClick={onToggleShuffle}
            className={`btn-tactile inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 ${
              shuffleEnabled
                ? 'border-[var(--sage-border)] bg-[var(--sage-soft)] text-[var(--sage-ink)]'
                : 'border-[var(--divider-strong)] bg-[var(--subtle-bg)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <Shuffle className="h-3.5 w-3.5" />
            <span>{shuffleEnabled ? 'Shuffled' : 'Due order'}</span>
          </button>
        </div>

        {/* Sound Effects */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <div className="min-w-0">
            <p className="text-sm font-medium text-[var(--ink-display)]">
              Cozy sound effects
            </p>
            <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
              Soft card-flip tap and gentle completion chime synthesized offline.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={soundEnabled}
            onClick={onToggleSound}
            className={`btn-tactile inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 ${
              soundEnabled
                ? 'border-[var(--sage-border)] bg-[var(--sage-soft)] text-[var(--sage-ink)]'
                : 'border-[var(--divider-strong)] bg-[var(--subtle-bg)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            }`}
          >
            {soundEnabled ? (
              <Volume2 className="h-3.5 w-3.5" />
            ) : (
              <VolumeX className="h-3.5 w-3.5" />
            )}
            <span>{soundEnabled ? 'On' : 'Muted'}</span>
          </button>
        </div>

        {/* Theme Switch */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <div className="min-w-0">
            <p className="text-sm font-medium text-[var(--ink-display)]">
              Appearance
            </p>
            <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
              Switch between soft dark slate and warm off-white ivory themes.
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleTheme}
            className="btn-tactile inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[var(--divider-strong)] bg-[var(--subtle-bg)] px-3.5 py-2 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--subtle-bg-hover)] whitespace-nowrap shrink-0"
          >
            {theme === 'dark' ? (
              <>
                <Moon className="h-3.5 w-3.5 text-[var(--sand)]" />
                <span>Dark</span>
              </>
            ) : (
              <>
                <Sun className="h-3.5 w-3.5 text-[var(--sage)]" />
                <span>Light</span>
              </>
            )}
          </button>
        </div>
      </section>

      {/* Offline Storage & JSON Backup */}
      <section className="glass-panel rounded-2xl p-5 sm:p-8">
        <div className="max-w-xl">
          <h2 className="font-display text-lg sm:text-xl font-medium tracking-tight text-[var(--ink-display)]">
            Offline Storage & JSON Backup
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
            All words, Persian meanings, SM-2 schedules, and review history stay saved locally in this browser. Export a JSON snapshot anytime to transfer between devices.
          </p>
        </div>

        <div className="mt-5 flex flex-wrap items-baseline gap-x-7 gap-y-2 border-y border-[var(--divider)] py-4 text-xs text-[var(--ink-secondary)] tabular-nums">
          <div>
            <span className="font-mono text-base font-medium text-[var(--ink-display)]">
              {entries.length}
            </span>{' '}
            saved entries
          </div>
          <div>
            <span className="font-mono text-base font-medium text-[var(--sage)]">
              ~{storageKb} KB
            </span>{' '}
            in browser storage
          </div>
          <div>
            <span className="font-mono text-base font-medium text-[var(--sand)]">
              100%
            </span>{' '}
            offline client-side
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
          {/* Export Column */}
          <div className="flex flex-col justify-between space-y-4 border-b border-[var(--divider)] pb-6 md:border-b-0 md:border-r md:pb-0 md:pr-6">
            <div>
              <h3 className="text-sm font-medium text-[var(--ink-display)]">
                Export JSON
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                Download a complete, portable JSON file containing every entry, tag, example sentence, review interval, and analytics history.
              </p>
            </div>

            <div>
              <button
                type="button"
                onClick={handleExport}
                disabled={entries.length === 0}
                className="btn-tactile inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-[var(--sage-border)] bg-[var(--sage-soft)] px-5 py-2.5 text-sm font-medium text-[var(--sage-ink)] hover:bg-[var(--sage-soft-hover)] disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
              >
                <Download className="h-4 w-4 text-[var(--sage)]" />
                Export JSON
              </button>
            </div>
          </div>

          {/* Import Column */}
          <div className="flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div>
                <h3 className="text-sm font-medium text-[var(--ink-display)]">
                  Import JSON
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                  Restore from a previous backup or bring in a JSON list of English–Persian entries.
                </p>
              </div>

              <div
                role="group"
                aria-label="Import merge behavior"
                className="grid grid-cols-2 sm:inline-flex items-center gap-0.5 rounded-xl border border-[var(--divider)] bg-[var(--subtle-bg)] p-1"
              >
                <button
                  type="button"
                  onClick={() => setImportMode('merge')}
                  className={`btn-tactile min-h-[38px] sm:min-h-[32px] rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                    importMode === 'merge'
                      ? 'bg-[var(--sand-soft)] text-[var(--sand-ink)]'
                      : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  Merge with deck
                </button>
                <button
                  type="button"
                  onClick={() => setImportMode('replace')}
                  className={`btn-tactile min-h-[38px] sm:min-h-[32px] rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                    importMode === 'replace'
                      ? 'bg-[var(--clay-soft)] text-[var(--clay-ink)]'
                      : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  Replace all
                </button>
              </div>
            </div>

            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFileChange}
                className="sr-only"
                aria-label="Choose JSON backup file"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="btn-tactile inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-[var(--sand-border)] bg-[var(--sand-soft)] px-5 py-2.5 text-sm font-medium text-[var(--sand-ink)] hover:bg-[var(--sand-soft-hover)] whitespace-nowrap"
              >
                <Upload className="h-4 w-4 text-[var(--sand)]" />
                Import JSON
              </button>
            </div>
          </div>
        </div>

        {importError && (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-[var(--clay-border)] bg-[var(--clay-soft)] px-4 py-3 text-xs text-[var(--clay-ink)]"
          >
            {importError}
          </div>
        )}
      </section>

      {/* Install as Mobile / Home Screen App (hidden when already installed) */}
      {!isInstalled && (
        <section className="glass-panel rounded-2xl px-5 py-5 sm:px-6 space-y-3">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-sm font-medium text-[var(--ink-display)]">
                Add to Home Screen
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                Install Vajeh as a standalone web app on your phone or desktop for distraction-free study.
              </p>
            </div>

            <button
              type="button"
              onClick={handleInstallClick}
              className="btn-tactile inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-[var(--sage-border)] bg-[var(--sage-soft)] px-4 py-2 text-xs font-medium text-[var(--sage-ink)] hover:bg-[var(--sage-soft-hover)] whitespace-nowrap shrink-0"
            >
              <Smartphone className="h-4 w-4 text-[var(--sage)]" />
              <span>{isInstallable ? 'Install App' : 'How to Install'}</span>
            </button>
          </div>

          {showIOSGuide && !isInstallable && (
            <div className="border-t border-[var(--divider)] pt-3 text-xs leading-relaxed text-[var(--ink-secondary)] space-y-1 animate-view-fade">
              {isIOS ? (
                <>
                  <p>1. Tap the Share button in Safari&apos;s toolbar.</p>
                  <p>2. Scroll down and tap Add to Home Screen, then tap Add.</p>
                </>
              ) : (
                <>
                  <p>1. Open your browser menu (three dots or Share icon).</p>
                  <p>2. Select Add to Home Screen or Install App to launch Vajeh in full-screen standalone mode.</p>
                </>
              )}
            </div>
          )}
        </section>
      )}

      {/* Starter Deck Utility */}
      <section className="glass-panel rounded-2xl px-5 py-5 sm:px-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-sm font-medium text-[var(--ink-display)]">
            Starter Vocabulary Deck
          </h3>
          <p className="mt-1 text-xs text-[var(--ink-secondary)]">
            Add the curated 14-word English–Persian sample deck back if you want fresh examples to test.
          </p>
        </div>

        <div className="shrink-0">
          {confirmResetStarter ? (
            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  onRestoreStarterDeck();
                  setConfirmResetStarter(false);
                }}
                className="btn-tactile min-h-[42px] flex-1 sm:flex-none rounded-xl border border-[var(--sage-border)] bg-[var(--sage-soft)] px-3.5 py-2 font-medium text-[var(--sage-ink)] hover:bg-[var(--sage-soft-hover)]"
              >
                Confirm Merge
              </button>
              <button
                type="button"
                onClick={() => setConfirmResetStarter(false)}
                className="min-h-[42px] rounded-xl px-3 py-2 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmResetStarter(true)}
              className="btn-tactile inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-[var(--divider-strong)] bg-[var(--subtle-bg)] px-4 py-2 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--subtle-bg-hover)] whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[var(--ink-secondary)]" />
              Load Sample Words
            </button>
          )}
        </div>
      </section>
    </div>
  );
};
