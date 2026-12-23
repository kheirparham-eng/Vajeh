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
  { value: 'all', label: 'Any Date' },
  { value: 'due', label: 'Due Today' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'upcoming', label: 'Upcoming' },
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
        // Default: due soonest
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

  return (
    <div className="space-y-6">
      {/* Search & Filter Controls */}
      <section
        aria-label="Search and filter vocabulary"
        className="glass-panel rounded-2xl p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          {/* Live Search Input */}
          <div className="relative flex-1">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#737B75]"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search English words, Persian meanings, IPA, or examples..."
              aria-label="Search vocabulary"
              className="glass-input w-full rounded-xl py-2.5 pl-10 pr-9 text-sm text-[#E9ECE8] placeholder:text-[#737B75]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#737B75] hover:text-[#E9ECE8] transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Sort Select */}
          <div className="flex items-center gap-2 shrink-0">
            <label htmlFor="vocab-sort" className="text-xs text-[#737B75] whitespace-nowrap">
              Sort
            </label>
            <select
              id="vocab-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="glass-input rounded-xl px-3 py-2.5 text-xs font-medium text-[#D8DDD8] bg-[#181B19]"
            >
              <option value="due">Due soonest</option>
              <option value="alphabetical">A to Z</option>
              <option value="newest">Recently added</option>
              <option value="mastery">Highest mastery</option>
            </select>
          </div>
        </div>

        {/* Interactive Segmented Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-3">
            {/* Mastery Status Filter */}
            <div
              role="group"
              aria-label="Filter by mastery status"
              className="inline-flex items-center gap-0.5 rounded-xl bg-white/[0.03] p-1 border border-white/[0.06]"
            >
              {MASTERY_OPTIONS.map((opt) => {
                const active = masteryFilter === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setMasteryFilter(opt.value)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#94AE9A]/20 text-[#EEF1ED]'
                        : 'text-[#8E9690] hover:text-[#D8DDD8]'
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
              className="inline-flex items-center gap-0.5 rounded-xl bg-white/[0.03] p-1 border border-white/[0.06]"
            >
              {DUE_OPTIONS.map((opt) => {
                const active = dueFilter === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setDueFilter(opt.value)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#D9C892]/18 text-[#EFE6C8]'
                        : 'text-[#8E9690] hover:text-[#D8DDD8]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs text-[#737B75] tabular-nums">
            <span>
              {filteredEntries.length} of {entries.length} words
            </span>
            {hasActiveFilters && (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="text-[#D9C892] hover:text-[#E7D9AC] transition-colors whitespace-nowrap"
                >
                  Clear filters
                </button>
              </>
            )}
          </div>
        </div>

        {/* Interactive Tag Filter Row */}
        {allTags.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto border-t border-white/[0.06] pt-3.5 pb-0.5">
            <span className="text-xs text-[#737B75] shrink-0 mr-1">Tags</span>
            <button
              type="button"
              onClick={() => setSelectedTag('all')}
              className={`rounded-lg px-2.5 py-1 text-xs transition-colors whitespace-nowrap shrink-0 ${
                selectedTag === 'all'
                  ? 'bg-white/[0.09] text-[#E9ECE8]'
                  : 'text-[#8E9690] hover:text-[#D8DDD8] hover:bg-white/[0.04]'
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
                  className={`rounded-lg px-2.5 py-1 text-xs transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#94AE9A]/20 text-[#DCE7DE]'
                      : 'text-[#8E9690] hover:text-[#D8DDD8] hover:bg-white/[0.04]'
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
        <div className="glass-panel rounded-2xl px-8 py-14 text-center">
          <p className="font-display text-xl font-medium text-[#E9ECE8]">
            {entries.length === 0 ? 'No words saved yet' : 'No matching words'}
          </p>
          <p className="mx-auto mt-2 max-w-sm text-sm text-[#A4ABA5]">
            {entries.length === 0
              ? 'Add your first English–Persian vocabulary entry to start building your offline deck.'
              : 'Try adjusting your search query or clearing one of the active filters.'}
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={clearAllFilters}
                className="rounded-xl bg-white/[0.05] border border-white/10 px-4 py-2 text-xs font-medium text-[#E9ECE8] hover:bg-white/[0.09] transition-colors"
              >
                Reset Filters
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAddModal}
                className="inline-flex items-center gap-2 rounded-xl bg-[#94AE9A]/20 border border-[#94AE9A]/35 px-4 py-2 text-xs font-medium text-[#E9ECE8] hover:bg-[#94AE9A]/28 transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Word
              </button>
            )}
          </div>
        </div>
      ) : (
        <section
          aria-label="Vocabulary entries"
          className="glass-panel rounded-2xl divide-y divide-white/[0.06] overflow-hidden"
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
                ? 'text-[#94AE9A]'
                : mastery === 'learning'
                  ? 'text-[#D9C892]'
                  : 'text-[#A4ABA5]';

            return (
              <article
                key={entry.id}
                className="group px-5 py-5 sm:px-6 sm:py-5 hover:bg-white/[0.02] transition-colors"
              >
                <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between md:gap-8">
                  {/* Left: English word, IPA, metadata */}
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <h3
                        dir="ltr"
                        className="font-display text-xl font-medium tracking-tight text-[#EEF1ED]"
                      >
                        {entry.english}
                      </h3>

                      {entry.ipa && (
                        <span
                          dir="ltr"
                          className="font-mono text-xs text-[#94AE9A]/85"
                        >
                          {entry.ipa}
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => speakEnglishWord(entry.english)}
                        aria-label={`Pronounce ${entry.english}`}
                        title="Listen"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#737B75] hover:bg-white/[0.06] hover:text-[#E9ECE8] transition-colors"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {/* Clean unboxed typographic metadata */}
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#737B75] tabular-nums">
                      <span className="capitalize text-[#A4ABA5]">
                        {entry.partOfSpeech}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className={masteryColor}>{masteryText}</span>
                      <span aria-hidden="true">·</span>
                      <span className={entryIsDue ? 'text-[#D9C892]' : 'text-[#8E9690]'}>
                        {dueLabel}
                      </span>
                      {entry.tags.length > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#8E9690]">
                            {entry.tags.join(', ')}
                          </span>
                        </>
                      )}
                    </div>

                    {entry.example && (
                      <p
                        dir="ltr"
                        className="pt-1 text-sm leading-relaxed text-[#9DA59F]"
                      >
                        {entry.example}
                      </p>
                    )}
                  </div>

                  {/* Right: Persian Meaning + Row Actions */}
                  <div className="flex flex-col items-stretch justify-between gap-3 md:items-end md:min-w-[240px] md:max-w-[340px]">
                    <p
                      dir="rtl"
                      lang="fa"
                      className="persian-text text-right text-lg font-normal text-[#F0EDE5]"
                    >
                      {entry.persian}
                    </p>

                    <div className="flex items-center justify-end gap-1.5">
                      {isDeleting ? (
                        <div className="flex items-center gap-2 text-xs">
                          <span className="text-[#A4ABA5]">Delete word?</span>
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteEntry(entry.id);
                              setConfirmDeleteId(null);
                            }}
                            className="rounded-lg bg-[#C99B92]/20 border border-[#C99B92]/40 px-2.5 py-1 font-medium text-[#E8C5BE] hover:bg-[#C99B92]/30 transition-colors"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-lg px-2 py-1 text-[#A4ABA5] hover:text-[#E9ECE8] transition-colors"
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
                              className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs text-[#737B75] hover:bg-white/[0.06] hover:text-[#D9C892] transition-colors"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              <span className="hidden sm:inline">Reset</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onEditEntry(entry)}
                            aria-label={`Edit ${entry.english}`}
                            className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs text-[#A4ABA5] hover:bg-white/[0.06] hover:text-[#E9ECE8] transition-colors"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(entry.id)}
                            aria-label={`Delete ${entry.english}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#737B75] hover:bg-[#C99B92]/15 hover:text-[#D6AAA0] transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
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
