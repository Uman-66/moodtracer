"use client";

import { Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { errorMessage } from "@/lib/api";
import type { Tag, TagWithCount } from "@/lib/types";
import { Button } from "@/components/ui/Button";

interface TagPickerProps {
  tags: TagWithCount[];
  selectedIds: string[];
  onToggle: (id: string) => void;
  onCreateTag: (name: string) => Promise<Tag>;
}

export function TagPicker({ tags, selectedIds, onToggle, onCreateTag }: TagPickerProps) {
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || creating) return;
    setCreating(true);
    setCreateError(null);
    try {
      await onCreateTag(trimmed);
      setName("");
    } catch (error) {
      setCreateError(errorMessage(error));
    } finally {
      setCreating(false);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Tags">
        {tags.length === 0 ? <p className="text-xs text-muted">No tags yet. Create one below, like “Work” or “Family”.</p> : null}
        {tags.map((tag) => {
          const active = selectedIds.includes(tag.id);
          return (
            <button
              key={tag.id}
              type="button"
              aria-pressed={active}
              onClick={() => onToggle(tag.id)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? "border-accent bg-accent text-accent-ink"
                  : "border-border bg-surface text-text-2 hover:border-white/20 hover:text-text"
              }`}
            >
              <span
                className="inline-block h-2 w-2 rounded-full"
                style={{ backgroundColor: tag.color ?? (active ? "var(--accent-ink)" : "var(--text-2)") }}
                aria-hidden="true"
              />
              {tag.name}
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label htmlFor="new-tag-name" className="sr-only">
          New tag name
        </label>
        <input
          id="new-tag-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              // Creating a tag must not submit the whole entry form.
              event.preventDefault();
              void handleCreate(event);
            }
          }}
          maxLength={50}
          placeholder="New tag name"
          className="h-9 w-44 rounded-xl border border-border bg-bg px-3 text-sm text-text outline-none transition-colors placeholder:text-muted focus:border-accent"
        />
        <Button variant="secondary" size="sm" onClick={(event) => void handleCreate(event)} loading={creating} disabled={!name.trim()}>
          <Plus size={14} aria-hidden="true" />
          Add tag
        </Button>
      </div>
      {createError ? (
        <p role="alert" className="mt-1.5 text-xs text-danger">
          {createError}
        </p>
      ) : null}
    </div>
  );
}
