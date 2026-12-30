"use client";

import { CalendarDays } from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { formatLong } from "@/lib/dates";
import type { EntryPayload, MoodScore, Tag, TagWithCount } from "@/lib/types";
import { MoodSelector } from "@/components/mood/MoodSelector";
import { Button } from "@/components/ui/Button";
import { TagPicker } from "./TagPicker";

export interface EntryFormValues {
  entry_date: string;
  mood_score: MoodScore | null;
  title: string;
  notes: string;
  tag_ids: string[];
}

interface EntryFormProps {
  initial: EntryFormValues;
  tags: TagWithCount[];
  saving?: boolean;
  submitLabel?: string;
  cancelLabel?: string;
  lockDate?: boolean;
  onDirtyChange?: (dirty: boolean) => void;
  onCreateTag: (name: string) => Promise<Tag>;
  onSubmit: (payload: EntryPayload) => void;
  onCancel: () => void;
  extraActions?: ReactNode;
}

export const inputClass =
  "w-full rounded-xl border border-border bg-bg px-3.5 py-2.5 text-sm text-text outline-none transition-colors placeholder:text-muted focus:border-accent";

export function EntryForm({
  initial,
  tags,
  saving = false,
  submitLabel = "Save entry",
  cancelLabel = "Cancel",
  lockDate = false,
  onDirtyChange,
  onCreateTag,
  onSubmit,
  onCancel,
  extraActions,
}: EntryFormProps) {
  const [entryDate, setEntryDate] = useState(initial.entry_date);
  const [moodScore, setMoodScore] = useState<MoodScore | null>(initial.mood_score);
  const [title, setTitle] = useState(initial.title);
  const [notes, setNotes] = useState(initial.notes);
  const [tagIds, setTagIds] = useState<string[]>(initial.tag_ids);
  const [createdTags, setCreatedTags] = useState<Tag[]>([]);

  const allTags = useMemo<TagWithCount[]>(() => {
    const seen = new Set(tags.map((tag) => tag.id));
    const extras = createdTags.filter((tag) => !seen.has(tag.id)).map((tag) => ({ ...tag, entry_count: 0 }));
    return [...tags, ...extras];
  }, [tags, createdTags]);

  const dirty = useMemo(() => {
    if (moodScore !== initial.mood_score) return true;
    if (!lockDate && entryDate !== initial.entry_date) return true;
    if (title !== initial.title) return true;
    if (notes !== initial.notes) return true;
    if (tagIds.length !== initial.tag_ids.length) return true;
    const before = new Set(initial.tag_ids);
    return tagIds.some((id) => !before.has(id));
  }, [entryDate, initial, lockDate, moodScore, notes, tagIds, title]);

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  const toggleTag = (id: string) => {
    setTagIds((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  };

  const handleCreateTag = async (name: string): Promise<Tag> => {
    const tag = await onCreateTag(name);
    setCreatedTags((current) => [...current, tag]);
    setTagIds((current) => (current.includes(tag.id) ? current : [...current, tag.id]));
    return tag;
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!moodScore || !entryDate || saving) return;
    onSubmit({
      entry_date: entryDate,
      mood_score: moodScore,
      title: title.trim() ? title.trim() : null,
      notes: notes.trim() ? notes.trim() : null,
      tag_ids: tagIds,
    });
  };

  return (
    <form id="entry-form" onSubmit={handleSubmit} className="space-y-5" noValidate>
      {lockDate ? (
        <div>
          <p className="mb-1.5 text-sm font-medium">Date</p>
          <div className="flex h-11 max-w-64 items-center gap-2.5 rounded-xl border border-border bg-surface-2 px-3.5 text-sm text-text-2">
            <CalendarDays size={15} className="shrink-0 text-muted" aria-hidden="true" />
            <span className="truncate">{formatLong(entryDate)}</span>
          </div>
          <p className="mt-1.5 text-xs text-muted">The date stays fixed when you edit an entry.</p>
        </div>
      ) : (
        <div>
          <label htmlFor="entry-date" className="mb-1.5 block text-sm font-medium">
            Date
          </label>
          <input
            id="entry-date"
            type="date"
            value={entryDate}
            min="1900-01-01"
            max="2200-12-31"
            required
            onChange={(event) => setEntryDate(event.target.value)}
            className={`${inputClass} max-w-56`}
          />
          <p className="mt-1.5 text-xs text-muted">One entry per date. Past dates are welcome for historical check-ins.</p>
        </div>
      )}

      <fieldset>
        <legend className="mb-2 text-sm font-medium">
          Mood <span className="font-normal text-muted">(required)</span>
        </legend>
        <MoodSelector value={moodScore} onChange={setMoodScore} />
      </fieldset>

      <div>
        <label htmlFor="entry-title" className="mb-1.5 block text-sm font-medium">
          Title <span className="font-normal text-muted">(optional)</span>
        </label>
        <input
          id="entry-title"
          type="text"
          value={title}
          maxLength={200}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="A short headline for the day"
          className={inputClass}
        />
      </div>

      <div>
        <label htmlFor="entry-notes" className="mb-1.5 block text-sm font-medium">
          Journal <span className="font-normal text-muted">(optional)</span>
        </label>
        <textarea
          id="entry-notes"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          rows={7}
          placeholder="What happened today? What do you want to remember?"
          className={`${inputClass} min-h-36 resize-y leading-relaxed`}
        />
        <p className="mt-1.5 text-xs text-muted">Write as much or as little as you like. A mood alone is enough.</p>
      </div>

      <div>
        <p className="mb-2 text-sm font-medium">
          Tags <span className="font-normal text-muted">(optional)</span>
        </p>
        <TagPicker tags={allTags} selectedIds={tagIds} onToggle={toggleTag} onCreateTag={handleCreateTag} />
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
        {extraActions ? <div className="mr-auto">{extraActions}</div> : null}
        <Button variant="secondary" onClick={onCancel} disabled={saving}>
          {cancelLabel}
        </Button>
        <Button type="submit" loading={saving} disabled={!moodScore || !entryDate}>
          {submitLabel}
        </Button>
      </div>
      {!moodScore ? <p className="text-right text-xs text-muted">Choose a mood score to save this entry.</p> : null}
    </form>
  );
}
