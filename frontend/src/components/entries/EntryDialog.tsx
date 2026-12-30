"use client";

import { FilePenLine, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { ApiError, api, errorMessage } from "@/lib/api";
import { formatLong, formatMedium, timestampLabel } from "@/lib/dates";
import { getMood, moodInk } from "@/lib/moods";
import type { Entry, EntryPayload, Tag } from "@/lib/types";
import { useApi } from "@/lib/hooks";
import { useRefreshData } from "@/components/providers/DataProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Modal } from "@/components/ui/Modal";
import { LoadingBlock } from "@/components/ui/States";
import { MoodBadge } from "@/components/mood/MoodBadge";
import { EntryForm, type EntryFormValues } from "./EntryForm";

export type EntryModalState =
  | { mode: "loading"; date: string }
  | { mode: "create"; date: string }
  | { mode: "edit"; entry: Entry }
  | { mode: "view"; entry: Entry };

interface EntryDialogProps {
  state: EntryModalState;
  onClose: () => void;
  onSwitchToEdit: (entry: Entry) => void;
}

export function EntryDialog({ state, onClose, onSwitchToEdit }: EntryDialogProps) {
  const { toast } = useToast();
  const refresh = useRefreshData();
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const tagsState = useApi(() => api.listTags(), []);

  useEffect(() => {
    setDirty(false);
    setConfirmDiscard(false);
  }, [state]);

  const title =
    state.mode === "loading"
      ? formatLong(state.date)
      : state.mode === "create"
        ? "New check-in"
        : formatLong(state.entry.entry_date);
  const subtitle =
    state.mode === "create"
      ? formatLong(state.date)
      : state.mode === "edit"
        ? "Update this day's mood, journal or tags"
        : state.mode === "view"
          ? (state.entry.title ?? undefined)
          : undefined;
  const dateLabel =
    state.mode === "loading" || state.mode === "create" ? state.date : state.entry.entry_date;

  const requestClose = useCallback(() => {
    if ((state.mode === "edit" || state.mode === "create") && dirty && !saving) {
      setConfirmDiscard(true);
      return;
    }
    onClose();
  }, [dirty, onClose, saving, state.mode]);

  const handleCreateTag = async (name: string): Promise<Tag> => {
    const tag = await api.createTag(name);
    refresh();
    return tag;
  };

  const handleSubmit = async (payload: EntryPayload) => {
    setSaving(true);
    try {
      if (state.mode === "create") {
        await api.createEntry(payload);
        toast(`Entry saved for ${formatMedium(payload.entry_date)}`);
      } else if (state.mode === "edit") {
        // Update the existing record by id. The date is fixed while editing.
        await api.updateEntry(state.entry.id, {
          mood_score: payload.mood_score,
          title: payload.title,
          notes: payload.notes,
          tag_ids: payload.tag_ids,
        });
        toast(`Entry updated for ${formatMedium(payload.entry_date)}`);
      }
      setDirty(false);
      refresh();
      onClose();
    } catch (error) {
      if (state.mode === "create" && error instanceof ApiError && error.status === 409) {
        const existing = await api.getEntryByDate(payload.entry_date).catch(() => null);
        if (existing) {
          toast("An entry already exists for this date. You are now editing it.", "info");
          onSwitchToEdit(existing);
          return;
        }
      }
      toast(errorMessage(error), "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (state.mode !== "edit" && state.mode !== "view") return;
    setDeleting(true);
    try {
      await api.deleteEntry(state.entry.id);
      toast(`Entry deleted for ${formatMedium(state.entry.entry_date)}`);
      setConfirmDelete(false);
      refresh();
      onClose();
    } catch (error) {
      toast(errorMessage(error), "error");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <Modal
        title={title}
        subtitle={subtitle}
        onClose={() => {
          if (!confirmDiscard) requestClose();
        }}
        wide={state.mode !== "view"}
      >
        {state.mode === "loading" ? (
          <LoadingBlock label="Looking up this day…" />
        ) : state.mode === "view" ? (
          <EntryView entry={state.entry} onEdit={() => onSwitchToEdit(state.entry)} onDelete={() => setConfirmDelete(true)} />
        ) : (
          <EntryForm
            key={state.mode === "edit" ? state.entry.id : `create-${state.date}`}
            initial={
              state.mode === "edit"
                ? {
                    entry_date: state.entry.entry_date,
                    mood_score: state.entry.mood_score,
                    title: state.entry.title ?? "",
                    notes: state.entry.notes ?? "",
                    tag_ids: state.entry.tags.map((tag) => tag.id),
                  }
                : ({ entry_date: state.date, mood_score: null, title: "", notes: "", tag_ids: [] } satisfies EntryFormValues)
            }
            tags={tagsState.data ?? []}
            saving={saving}
            lockDate={state.mode === "edit"}
            onDirtyChange={setDirty}
            submitLabel={state.mode === "edit" ? "Save changes" : "Save entry"}
            onCreateTag={handleCreateTag}
            onSubmit={handleSubmit}
            onCancel={requestClose}
            extraActions={
              state.mode === "edit" ? (
                <Button variant="danger-ghost" onClick={() => setConfirmDelete(true)} disabled={saving} size="sm">
                  <Trash2 size={14} aria-hidden="true" />
                  Delete
                </Button>
              ) : null
            }
          />
        )}
      </Modal>

      {confirmDelete && (state.mode === "edit" || state.mode === "view") ? (
        <ConfirmDialog
          title="Delete this entry?"
          message={`The mood, journal and tags for ${formatLong(state.entry.entry_date)} will be removed. This cannot be undone.`}
          confirmLabel="Delete entry"
          loading={deleting}
          onConfirm={() => void handleDelete()}
          onCancel={() => setConfirmDelete(false)}
        />
      ) : null}

      {confirmDiscard && (state.mode === "edit" || state.mode === "create") ? (
        <ConfirmDialog
          title="Discard unsaved changes?"
          message={`Your changes for ${formatLong(dateLabel)} have not been saved.`}
          confirmLabel="Discard changes"
          cancelLabel="Keep editing"
          onConfirm={() => {
            setConfirmDiscard(false);
            setDirty(false);
            onClose();
          }}
          onCancel={() => setConfirmDiscard(false)}
        />
      ) : null}
    </>
  );
}

function EntryView({ entry, onEdit, onDelete }: { entry: Entry; onEdit: () => void; onDelete: () => void }) {
  const mood = getMood(entry.mood_score);
  return (
    <div className="space-y-5">
      <div
        className="flex items-center gap-4 rounded-2xl p-4 sm:p-5"
        style={{ backgroundColor: mood?.color, color: moodInk(entry.mood_score) }}
      >
        <span className="font-display text-4xl font-bold leading-none tabular-nums">{entry.mood_score}</span>
        <div>
          <p className="text-lg font-semibold leading-tight">{entry.mood_label}</p>
          <p className="text-sm opacity-80">{mood?.description}</p>
        </div>
      </div>

      <div>
        <h3 className="mb-1.5 text-sm font-medium">Journal</h3>
        {entry.notes ? (
          <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed text-text">{entry.notes}</p>
        ) : (
          <p className="text-sm text-muted">No notes for this day.</p>
        )}
      </div>

      {entry.tags.length > 0 ? (
        <div>
          <h3 className="mb-1.5 text-sm font-medium">Tags</h3>
          <div className="flex flex-wrap gap-2">
            {entry.tags.map((tag) => (
              <span
                key={tag.id}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-2 px-3 py-1 text-xs font-medium text-text-2"
              >
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ backgroundColor: tag.color ?? "var(--muted)" }}
                  aria-hidden="true"
                />
                {tag.name}
              </span>
            ))}
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
        <Button variant="danger-ghost" onClick={onDelete} size="sm">
          <Trash2 size={14} aria-hidden="true" />
          Delete
        </Button>
        <div className="ml-auto flex items-center gap-2">
          <MoodBadge score={entry.mood_score} size="sm" />
          <Button onClick={onEdit} size="sm">
            <FilePenLine size={14} aria-hidden="true" />
            Edit entry
          </Button>
        </div>
      </div>
      <p className="text-xs text-muted">
        Saved {timestampLabel(entry.created_at)} · Updated {timestampLabel(entry.updated_at)}
      </p>
    </div>
  );
}
