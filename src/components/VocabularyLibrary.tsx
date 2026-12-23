import React, { useMemo, useState } from 'react';
import {
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import {
  diffDaysFromToday,
  formatDueLabel,
  getLocalDateString,
  getMasteryStatus,
  isDueToday,
  isOverdue,
} from '../lib/sm2';
import { speakEnglishWord } from '../lib/storage';
import type {
  DueFilter,
  MasteryStatus,
  SortOption,
  VocabEntry,
} from '../types/vocab';

interface VocabularyLibraryProps {
  entries: VocabEntry[];
  onEditEntry: (entry: VocabEntry) => void;
  onDeleteEntry: (id: string) => void;
  onResetProgress: (id: string) => void;
  onOpenAddModal: () => void;
}

const MASTERY_OPTIONS: { value: 'all' | MasteryStatus; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'new', label: 'New' },
  { value: 'learning', label: 'Learning' },
  { value: 'mastered', label: 'Mastered' },
];

const DUE_OPTIONS: { value: DueFilter; label: string }[] = [
  { value: 'all', label: 'Any' },
  { value: 'due', label: 'Due' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'upcoming', label: 'Later' },
];

export const VocabularyLibrary: React.FC<VocabularyLibraryProps> = ({
  entries,
  onEditEntry,
  onDeleteEntry,
  onResetProgress,
  onOpenAddModal,
}) => {
  const todayStr = getLocalDateString();
  const [searchQuery, setSearchQuery] = useState('');
  const [masteryFilter, setMasteryFilter] = useState<'all' | MasteryStatus>('all');
  const [dueFilter, setDueFilter] = useState<DueFilter>('all');
  const [selectedTag, setSelectedTag] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortOption>('due');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const allTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const entry of entries) {
      for (const tag of entry.tags) {
        counts.set(tag, (counts.get(tag) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([tag]) => tag);
  }, [entries]);

  const filteredEntries = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return entries
      .filter((entry) => {
        if (masteryFilter !== 'all' && getMasteryStatus(entry) !== masteryFilter) {
          return false;
        }

        if (dueFilter === 'due' && !isDueToday(entry, todayStr)) {
          return false;
        }
        if (dueFilter === 'overdue' && !isOverdue(entry, todayStr)) {
          return false;
        }
        if (dueFilter === 'upcoming' && isDueToday(entry, todayStr)) {
          return false;
        }

        if (selectedTag !== 'all' && !entry.tags.includes(selectedTag)) {
          return false;
        }

        if (query) {
          const haystacks = [
            entry.english,
            entry.persian,
            entry.ipa ?? '',
            entry.example ?? '',
            entry.partOfSpeech,
            ...entry.tags,
          ];
          return haystacks.some((h) => h.toLowerCase().includes(query));
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'alphabetical') {
          return a.english.localeCompare(b.english);
        }
        if (sortBy === 'newest') {
          return b.createdAt.localeCompare(a.createdAt);
        }
        if (sortBy === 'mastery') {
          if (b.interval !== a.interval) return b.interval - a.interval;
          return b.repetitions - a.repetitions;
        }
        const diffA = diffDaysFromToday(a.nextReviewDate, todayStr);
        const diffB = diffDaysFromToday(b.nextReviewDate, todayStr);
        if (diffA !== diffB) return diffA - diffB;
        return a.english.localeCompare(b.english);
      });
  }, [entries, searchQuery, masteryFilter, dueFilter, selectedTag, sortBy, todayStr]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    masteryFilter !== 'all' ||
    dueFilter !== 'all' ||
    selectedTag !== 'all';

  const clearAllFilters = () => {
    setSearchQuery('');
    setMasteryFilter('all');
    setDueFilter('all');
    setSelectedTag('all');
  };

  const filterKey = `${masteryFilter}-${dueFilter}-${selectedTag}-${sortBy}`;

  return (
    <div className="space-y-5 sm:space-y-6 animate-view-fade">
      {/* Search & Filter Controls */}
      <section
        aria-label="Search and filter vocabulary"
        className="glass-panel rounded-2xl p-4 sm:p-6 space-y-3.5 sm:space-y-4"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          {/* Live Search Input (16px on mobile to prevent auto-zoom) */}
          <div className="relative flex-1">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search words, Persian meanings, IPA..."
              aria-label="Search vocabulary"
              className="glass-input min-h-[44px] w-full rounded-xl py-2.5 pl-10 pr-10 text-base sm:text-sm"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Sort Select */}
          <div className="flex items-center gap-2 shrink-0">
            <label htmlFor="vocab-sort" className="text-xs text-[var(--ink-muted)] whitespace-nowrap">
              Sort
            </label>
            <select
              id="vocab-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="glass-input min-h-[44px] flex-1 sm:flex-none rounded-xl px-3 py-2 text-base sm:text-xs font-medium"
            >
              <option value="due">Due soonest</option>
              <option value="alphabetical">A to Z</option>
              <option value="newest">Recently added</option>
              <option value="mastery">Highest mastery</option>
            </select>
          </div>
        </div>

        {/* Interactive Segmented Filters — stack cleanly on narrow phones with zero clipping */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between pt-0.5">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
            {/* Mastery Status Filter */}
            <div
              role="group"
              aria-label="Filter by mastery status"
              className="grid grid-cols-4 sm:inline-flex items-center gap-0.5 rounded-xl bg-[var(--subtle-bg)] p-1 border border-[var(--divider)]"
            >
              {MASTERY_OPTIONS.map((opt) => {
                const active = masteryFilter === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setMasteryFilter(opt.value)}
                    className={`btn-tactile min-h-[38px] sm:min-h-[32px] rounded-lg px-2 sm:px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                      active
                        ? 'bg-[var(--sage-soft)] text-[var(--sage-ink)]'
                        : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {/* Due Date Filter */}
            <div
              role="group"
              aria-label="Filter by due date"
              className="grid grid-cols-4 sm:inline-flex items-center gap-0.5 rounded-xl bg-[var(--subtle-bg)] p-1 border border-[var(--divider)]"
            >
              {DUE_OPTIONS.map((opt) => {
                const active = dueFilter === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setDueFilter(opt.value)}
                    className={`btn-tactile min-h-[38px] sm:min-h-[32px] rounded-lg px-2 sm:px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                      active
                        ? 'bg-[var(--sand-soft)] text-[var(--sand-ink)]'
                        : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-start gap-3 text-xs text-[var(--ink-muted)] tabular-nums">
            <span>
              {filteredEntries.length} of {entries.length} words
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="min-h-[32px] px-1 text-[var(--sage)] font-medium hover:underline underline-offset-4 transition-colors whitespace-nowrap"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>

        {/* Interactive Tag Filter Row — wraps naturally with zero horizontal scrolling */}
        {allTags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--divider)] pt-3">
            <span className="text-xs text-[var(--ink-muted)] mr-1">Tags</span>
            <button
              type="button"
              onClick={() => setSelectedTag('all')}
              className={`btn-tactile min-h-[34px] sm:min-h-[28px] rounded-lg px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                selectedTag === 'all'
                  ? 'bg-[var(--subtle-bg-hover)] text-[var(--ink-display)]'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--subtle-bg)]'
              }`}
            >
              All
            </button>
            {allTags.map((tag) => {
              const active = selectedTag === tag;
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setSelectedTag(active ? 'all' : tag)}
                  className={`btn-tactile min-h-[34px] sm:min-h-[28px] rounded-lg px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                    active
                      ? 'bg-[var(--sage-soft)] text-[var(--sage-ink)]'
                      : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--subtle-bg)]'
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Entries List */}
      {filteredEntries.length === 0 ? (
        <div className="glass-panel rounded-2xl px-6 py-12 sm:px-8 sm:py-14 text-center animate-view-fade">
          <p className="font-display text-xl font-medium text-[var(--ink-display)]">
            {entries.length === 0 ? 'No words saved yet' : 'No matching words'}
          </p>
          <p className="mx-auto mt-2 max-w-sm text-sm text-[var(--ink-secondary)]">
            {entries.length === 0
              ? 'Add your first English–Persian vocabulary entry to start building your offline deck.'
              : 'Try adjusting your search query or clearing one of the active filters.'}
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={clearAllFilters}
                className="btn-tactile min-h-[44px] rounded-xl bg-[var(--subtle-bg)] border border-[var(--divider-strong)] px-5 py-2 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--subtle-bg-hover)]"
              >
                Reset Filters
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAddModal}
                className="btn-tactile inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--sage-soft)] border border-[var(--sage-border)] px-5 py-2 text-xs font-medium text-[var(--sage-ink)] hover:bg-[var(--sage-soft-hover)]"
              >
                <Plus className="h-4 w-4 text-[var(--sage)]" />
                Add Word
              </button>
            )}
          </div>
        </div>
      ) : (
        <section
          key={filterKey}
          aria-label="Vocabulary entries"
          className="glass-panel rounded-2xl divide-y divide-[var(--divider)] overflow-hidden animate-view-fade"
        >
          {filteredEntries.map((entry) => {
            const mastery = getMasteryStatus(entry);
            const dueLabel = formatDueLabel(entry, todayStr);
            const entryIsDue = isDueToday(entry, todayStr);
            const isDeleting = confirmDeleteId === entry.id;

            const masteryText =
              mastery === 'mastered'
                ? 'Mastered'
                : mastery === 'learning'
                  ? 'Learning'
                  : 'New';

            const masteryColor =
              mastery === 'mastered'
                ? 'text-[var(--sage)] font-medium'
                : mastery === 'learning'
                  ? 'text-[var(--sand)] font-medium'
                  : 'text-[var(--ink-secondary)]';

            return (
              <article
                key={entry.id}
                className="group px-4 py-4 sm:px-6 sm:py-5 hover:bg-[var(--subtle-bg)] transition-colors duration-150"
              >
                <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between md:gap-8">
                  {/* Left: English word, IPA, metadata */}
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <h3
                        dir="ltr"
                        className="font-display text-lg sm:text-xl font-medium tracking-tight text-[var(--ink-display)] break-words"
                      >
                        {entry.english}
                      </h3>

                      {entry.ipa && (
                        <span
                          dir="ltr"
                          className="font-mono text-xs text-[var(--sage)] break-all"
                        >
                          {entry.ipa}
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => speakEnglishWord(entry.english)}
                        aria-label={`Pronounce ${entry.english}`}
                        title="Listen"
                        className="btn-tactile inline-flex h-9 w-9 sm:h-7 sm:w-7 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:bg-[var(--subtle-bg-hover)] hover:text-[var(--ink-primary)]"
                      >
                        <Volume2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                      </button>
                    </div>

                    {/* Clean unboxed typographic metadata */}
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--ink-muted)] tabular-nums">
                      <span className="capitalize text-[var(--ink-secondary)]">
                        {entry.partOfSpeech}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className={masteryColor}>{masteryText}</span>
                      <span aria-hidden="true">·</span>
                      <span className={entryIsDue ? 'text-[var(--sand)] font-medium' : 'text-[var(--ink-secondary)]'}>
                        {dueLabel}
                      </span>
                      {entry.tags.length > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[var(--ink-secondary)] break-words">
                            {entry.tags.join(', ')}
                          </span>
                        </>
                      )}
                    </div>

                    {entry.example && (
                      <p
                        dir="ltr"
                        className="pt-1 text-sm leading-relaxed text-[var(--ink-secondary)] break-words"
                      >
                        {entry.example}
                      </p>
                    )}
                  </div>

                  {/* Right: Persian Meaning + Row Actions */}
                  <div className="flex flex-col items-stretch justify-between gap-2.5 md:items-end md:min-w-[240px] md:max-w-[340px]">
                    <p
                      dir="rtl"
                      lang="fa"
                      className="persian-text text-right text-base sm:text-lg font-normal text-[var(--ink-persian)] break-words"
                    >
                      {entry.persian}
                    </p>

                    <div className="flex items-center justify-end gap-1.5">
                      {isDeleting ? (
                        <div className="flex items-center gap-2 text-xs">
                          <span className="text-[var(--ink-secondary)]">Delete?</span>
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteEntry(entry.id);
                              setConfirmDeleteId(null);
                            }}
                            className="btn-tactile min-h-[38px] sm:min-h-[32px] rounded-lg bg-[var(--clay-soft)] border border-[var(--clay-border)] px-3 py-1 font-medium text-[var(--clay-ink)] hover:bg-[var(--clay-soft-hover)]"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="min-h-[38px] sm:min-h-[32px] rounded-lg px-2.5 py-1 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <>
                          {entry.lastReviewedAt && (
                            <button
                              type="button"
                              onClick={() => onResetProgress(entry.id)}
                              title="Reset review schedule to New"
                              aria-label={`Reset review progress for ${entry.english}`}
                              className="btn-tactile inline-flex min-h-[40px] sm:min-h-[32px] items-center gap-1 rounded-lg px-2.5 text-xs text-[var(--ink-muted)] hover:bg-[var(--subtle-bg-hover)] hover:text-[var(--sand)]"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              <span>Reset</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onEditEntry(entry)}
                            aria-label={`Edit ${entry.english}`}
                            className="btn-tactile inline-flex min-h-[40px] sm:min-h-[32px] items-center gap-1.5 rounded-lg px-3 text-xs text-[var(--ink-secondary)] hover:bg-[var(--subtle-bg-hover)] hover:text-[var(--ink-primary)]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(entry.id)}
                            aria-label={`Delete ${entry.english}`}
                            className="btn-tactile inline-flex h-10 w-10 sm:h-8 sm:w-8 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:bg-[var(--clay-soft)] hover:text-[var(--clay)]"
                          >
                            <Trash2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
};
