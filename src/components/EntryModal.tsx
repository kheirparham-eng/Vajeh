import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import {
  PARTS_OF_SPEECH,
  type PartOfSpeech,
  type VocabEntry,
  type VocabFormInput,
} from '../types/vocab';

interface EntryModalProps {
  isOpen: boolean;
  editingEntry: VocabEntry | null;
  existingTags: string[];
  onClose: () => void;
  onSave: (input: VocabFormInput, editingId?: string) => void;
}

export const EntryModal: React.FC<EntryModalProps> = ({
  isOpen,
  editingEntry,
  existingTags,
  onClose,
  onSave,
}) => {
  const [english, setEnglish] = useState('');
  const [persian, setPersian] = useState('');
  const [ipa, setIpa] = useState('');
  const [partOfSpeech, setPartOfSpeech] = useState<PartOfSpeech>('noun');
  const [example, setExample] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagDraft, setTagDraft] = useState('');
  const [error, setError] = useState<string | null>(null);

  const englishInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (editingEntry) {
      setEnglish(editingEntry.english);
      setPersian(editingEntry.persian);
      setIpa(editingEntry.ipa ?? '');
      setPartOfSpeech(editingEntry.partOfSpeech);
      setExample(editingEntry.example ?? '');
      setTags(editingEntry.tags);
    } else {
      setEnglish('');
      setPersian('');
      setIpa('');
      setPartOfSpeech('noun');
      setExample('');
      setTags([]);
    }
    setTagDraft('');
    setError(null);

    const timer = window.setTimeout(() => {
      englishInputRef.current?.focus();
    }, 60);
    return () => window.clearTimeout(timer);
  }, [isOpen, editingEntry]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const commitTagDraft = (raw: string) => {
    const pieces = raw
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    if (pieces.length === 0) return;
    setTags((prev) => {
      const next = [...prev];
      for (const piece of pieces) {
        if (!next.includes(piece)) {
          next.push(piece);
        }
      }
      return next;
    });
    setTagDraft('');
  };

  const toggleSuggestedTag = (tag: string) => {
    setTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEnglish = english.trim();
    const cleanPersian = persian.trim();

    if (!cleanEnglish) {
      setError('Please enter an English word or phrase.');
      return;
    }
    if (!cleanPersian) {
      setError('Please enter the Persian meaning.');
      return;
    }

    const finalTags = [...tags];
    if (tagDraft.trim()) {
      for (const piece of tagDraft.split(',')) {
        const t = piece.trim().toLowerCase();
        if (t && !finalTags.includes(t)) {
          finalTags.push(t);
        }
      }
    }

    onSave(
      {
        english: cleanEnglish,
        persian: cleanPersian,
        ipa: ipa.trim(),
        partOfSpeech,
        example: example.trim(),
        tags: finalTags,
      },
      editingEntry?.id
    );
    onClose();
  };

  const suggestedTags = existingTags.filter((t) => !tags.includes(t)).slice(0, 8);

  return (
    <div
      className="animate-backdrop-in fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:px-4 sm:py-6 backdrop-blur-md"
      style={{ backgroundColor: 'var(--modal-backdrop)' }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="entry-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-in modal-surface max-h-[92dvh] w-full max-w-xl overflow-y-auto overscroll-contain rounded-t-3xl sm:rounded-3xl px-5 pt-3 pb-6 sm:p-8 pb-safe"
      >
        {/* Subtle Mobile Sheet Drag Handle */}
        <div
          aria-hidden="true"
          className="mx-auto mb-3 h-1 w-10 rounded-full bg-[var(--divider-strong)] sm:hidden"
        />

        <div className="flex items-center justify-between gap-4 border-b border-[var(--divider)] pb-3.5 sm:pb-4">
          <h2
            id="entry-modal-title"
            className="font-display text-lg sm:text-xl font-medium text-[var(--ink-display)]"
          >
            {editingEntry ? 'Edit Vocabulary Entry' : 'Add New Word'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="btn-tactile flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-xl text-[var(--ink-secondary)] hover:bg-[var(--subtle-bg-hover)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-5 w-5 sm:h-4 sm:w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 sm:mt-5 space-y-4 sm:space-y-5">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-[var(--clay-border)] bg-[var(--clay-soft)] px-4 py-2.5 text-xs text-[var(--clay-ink)]"
            >
              {error}
            </div>
          )}

          {/* English Word */}
          <div className="space-y-1.5">
            <label
              htmlFor="field-english"
              className="block text-xs font-medium text-[var(--ink-secondary)]"
            >
              English word or phrase
            </label>
            <input
              ref={englishInputRef}
              id="field-english"
              type="text"
              dir="ltr"
              value={english}
              onChange={(e) => {
                setEnglish(e.target.value);
                if (error) setError(null);
              }}
              placeholder="e.g. ephemeral, cut corners"
              className="glass-input min-h-[44px] w-full rounded-xl px-4 py-2.5 text-base"
            />
          </div>

          {/* Persian Meaning (RTL) */}
          <div className="space-y-1.5">
            <label
              htmlFor="field-persian"
              className="block text-xs font-medium text-[var(--ink-secondary)]"
            >
              Persian meaning
            </label>
            <input
              id="field-persian"
              type="text"
              dir="rtl"
              lang="fa"
              value={persian}
              onChange={(e) => {
                setPersian(e.target.value);
                if (error) setError(null);
              }}
              placeholder="مثلاً: گذرا، ناپایدار، زودگذر"
              className="glass-input persian-text min-h-[44px] w-full rounded-xl px-4 py-2.5 text-right text-base"
            />
          </div>

          {/* Part of Speech + IPA */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="field-pos"
                className="block text-xs font-medium text-[var(--ink-secondary)]"
              >
                Part of speech
              </label>
              <select
                id="field-pos"
                value={partOfSpeech}
                onChange={(e) => setPartOfSpeech(e.target.value as PartOfSpeech)}
                className="glass-input min-h-[44px] w-full rounded-xl px-3.5 py-2.5 text-base sm:text-sm"
              >
                {PARTS_OF_SPEECH.map((pos) => (
                  <option key={pos.value} value={pos.value}>
                    {pos.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="field-ipa"
                className="block text-xs font-medium text-[var(--ink-secondary)]"
              >
                Pronunciation / IPA{' '}
                <span className="text-[var(--ink-muted)]">(optional)</span>
              </label>
              <input
                id="field-ipa"
                type="text"
                dir="ltr"
                value={ipa}
                onChange={(e) => setIpa(e.target.value)}
                placeholder="/ɪˈfem.ər.əl/"
                className="glass-input min-h-[44px] w-full rounded-xl px-4 py-2.5 font-mono text-base sm:text-sm"
              />
            </div>
          </div>

          {/* Example Sentence */}
          <div className="space-y-1.5">
            <label
              htmlFor="field-example"
              className="block text-xs font-medium text-[var(--ink-secondary)]"
            >
              Example sentence{' '}
              <span className="text-[var(--ink-muted)]">(optional)</span>
            </label>
            <textarea
              id="field-example"
              rows={2}
              dir="ltr"
              value={example}
              onChange={(e) => setExample(e.target.value)}
              placeholder="Write a short sentence showing how the word is naturally used."
              className="glass-input w-full resize-none rounded-xl px-4 py-2.5 text-base sm:text-sm leading-relaxed"
            />
          </div>

          {/* Tags / Categories */}
          <div className="space-y-2">
            <label
              htmlFor="field-tags"
              className="block text-xs font-medium text-[var(--ink-secondary)]"
            >
              Tags{' '}
              <span className="text-[var(--ink-muted)]">(press Enter or comma to add)</span>
            </label>

            <input
              id="field-tags"
              type="text"
              dir="ltr"
              value={tagDraft}
              onChange={(e) => setTagDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ',') {
                  e.preventDefault();
                  commitTagDraft(tagDraft);
                } else if (e.key === 'Backspace' && !tagDraft && tags.length > 0) {
                  setTags((prev) => prev.slice(0, -1));
                }
              }}
              onBlur={() => {
                if (tagDraft.trim()) commitTagDraft(tagDraft);
              }}
              placeholder="e.g. academic, daily, literature"
              className="glass-input min-h-[44px] w-full rounded-xl px-4 py-2.5 text-base sm:text-sm"
            />

            {tags.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {tags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setTags((prev) => prev.filter((t) => t !== tag))}
                    className="btn-tactile inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--sage-border)] bg-[var(--sage-soft)] px-2.5 py-1 text-xs font-medium text-[var(--sage-ink)] hover:bg-[var(--sage-soft-hover)]"
                  >
                    <span>{tag}</span>
                    <X className="h-3.5 w-3.5 text-[var(--sage)]" />
                  </button>
                ))}
              </div>
            )}

            {suggestedTags.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1 text-xs">
                <span className="text-[var(--ink-muted)] mr-1">Suggestions:</span>
                {suggestedTags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleSuggestedTag(tag)}
                    className="btn-tactile min-h-[32px] rounded-lg px-2.5 py-1 text-[var(--ink-secondary)] hover:bg-[var(--subtle-bg-hover)] hover:text-[var(--ink-primary)]"
                  >
                    + {tag}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 border-t border-[var(--divider)] pt-4 sm:pt-5">
            <button
              type="button"
              onClick={onClose}
              className="btn-tactile min-h-[46px] flex-1 sm:flex-none rounded-xl px-4 py-2.5 text-sm font-medium text-[var(--ink-secondary)] hover:bg-[var(--subtle-bg-hover)] hover:text-[var(--ink-primary)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-tactile min-h-[46px] flex-1 sm:flex-none rounded-xl border border-[var(--sage-border)] bg-[var(--sage-soft)] px-5 py-2.5 text-sm font-medium text-[var(--sage-ink)] hover:bg-[var(--sage-soft-hover)]"
            >
              {editingEntry ? 'Save Changes' : 'Add Word'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
