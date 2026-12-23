import React, { useRef, useState } from 'react';
import { Download, RotateCcw, Upload } from 'lucide-react';
import { buildExportPayload, parseImportJson } from '../lib/storage';
import { getLocalDateString } from '../lib/sm2';
import type { DailyStats, VocabEntry } from '../types/vocab';

interface BackupViewProps {
  entries: VocabEntry[];
  dailyStats: DailyStats;
  onImportEntries: (entries: VocabEntry[], mode: 'merge' | 'replace') => void;
  onRestoreStarterDeck: () => void;
  onNotify: (message: string, tone?: 'sage' | 'sand' | 'clay') => void;
}

export const BackupView: React.FC<BackupViewProps> = ({
  entries,
  dailyStats,
  onImportEntries,
  onRestoreStarterDeck,
  onNotify,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [importError, setImportError] = useState<string | null>(null);
  const [confirmResetStarter, setConfirmResetStarter] = useState(false);

  const storageBytes = new Blob([JSON.stringify(entries)]).size;
  const storageKb = Math.max(1, Math.round(storageBytes / 1024));

  const handleExport = () => {
    const payload = buildExportPayload(entries, dailyStats);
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
      const { entries: imported, skipped } = parseImportJson(text);
      onImportEntries(imported, importMode);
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

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <section className="glass-panel rounded-2xl p-6 sm:p-8">
        <div className="max-w-xl">
          <h2 className="font-display text-2xl font-medium tracking-tight text-[#EEF1ED]">
            Offline Storage & JSON Backup
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#A4ABA5]">
            All words, Persian meanings, and SM-2 spaced repetition schedules are stored locally in this browser. Export a JSON snapshot anytime to back up or transfer between devices.
          </p>
        </div>

        {/* Quiet Local Data Summary */}
        <div className="mt-6 flex flex-wrap items-baseline gap-x-8 gap-y-2 border-y border-white/[0.06] py-4 text-xs text-[#A4ABA5] tabular-nums">
          <div>
            <span className="font-mono text-base font-medium text-[#E9ECE8]">
              {entries.length}
            </span>{' '}
            saved entries
          </div>
          <div>
            <span className="font-mono text-base font-medium text-[#94AE9A]">
              ~{storageKb} KB
            </span>{' '}
            in browser storage
          </div>
          <div>
            <span className="font-mono text-base font-medium text-[#D9C892]">
              100%
            </span>{' '}
            offline client-side
          </div>
        </div>

        {/* Export & Import Actions */}
        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
          {/* Export Column */}
          <div className="flex flex-col justify-between space-y-4 border-b border-white/[0.06] pb-6 md:border-b-0 md:border-r md:pb-0 md:pr-6">
            <div>
              <h3 className="text-sm font-medium text-[#E9ECE8]">Export JSON</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#8E9690]">
                Download a complete, portable JSON file containing every entry, tag, example sentence, and review interval.
              </p>
            </div>

            <div>
              <button
                type="button"
                onClick={handleExport}
                disabled={entries.length === 0}
                className="inline-flex items-center gap-2 rounded-xl border border-[#94AE9A]/40 bg-[#94AE9A]/18 px-5 py-2.5 text-sm font-medium text-[#EEF1ED] hover:bg-[#94AE9A]/28 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
              >
                <Download className="h-4 w-4 text-[#B8D0BD]" />
                Export JSON
              </button>
            </div>
          </div>

          {/* Import Column */}
          <div className="flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div>
                <h3 className="text-sm font-medium text-[#E9ECE8]">Import JSON</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#8E9690]">
                  Restore from a previous backup or bring in a JSON list of English–Persian entries.
                </p>
              </div>

              <div
                role="group"
                aria-label="Import merge behavior"
                className="inline-flex items-center gap-0.5 rounded-xl border border-white/[0.06] bg-white/[0.03] p-1"
              >
                <button
                  type="button"
                  onClick={() => setImportMode('merge')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    importMode === 'merge'
                      ? 'bg-[#D9C892]/18 text-[#EFE6C8]'
                      : 'text-[#8E9690] hover:text-[#D8DDD8]'
                  }`}
                >
                  Merge with deck
                </button>
                <button
                  type="button"
                  onClick={() => setImportMode('replace')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    importMode === 'replace'
                      ? 'bg-[#C99B92]/20 text-[#E8C5BE]'
                      : 'text-[#8E9690] hover:text-[#D8DDD8]'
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
                className="inline-flex items-center gap-2 rounded-xl border border-[#D9C892]/35 bg-[#D9C892]/14 px-5 py-2.5 text-sm font-medium text-[#F0E8CE] hover:bg-[#D9C892]/22 transition-colors whitespace-nowrap"
              >
                <Upload className="h-4 w-4 text-[#D9C892]" />
                Import JSON
              </button>
            </div>
          </div>
        </div>

        {importError && (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-[#C99B92]/35 bg-[#C99B92]/12 px-4 py-3 text-xs text-[#E8C5BE]"
          >
            {importError}
          </div>
        )}
      </section>

      {/* Starter Deck Utility */}
      <section className="glass-panel rounded-2xl px-6 py-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-sm font-medium text-[#E9ECE8]">Starter Vocabulary Deck</h3>
          <p className="mt-1 text-xs text-[#8E9690]">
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
                className="rounded-xl border border-[#94AE9A]/40 bg-[#94AE9A]/20 px-3.5 py-2 font-medium text-[#EEF1ED] hover:bg-[#94AE9A]/30 transition-colors"
              >
                Confirm Merge
              </button>
              <button
                type="button"
                onClick={() => setConfirmResetStarter(false)}
                className="rounded-xl px-3 py-2 text-[#A4ABA5] hover:text-[#E9ECE8] transition-colors"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmResetStarter(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2 text-xs font-medium text-[#D6DBD6] hover:bg-white/[0.08] transition-colors whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#A4ABA5]" />
              Load Sample Words
            </button>
          )}
        </div>
      </section>
    </div>
  );
};
