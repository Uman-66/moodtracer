"use client";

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
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <span
          className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[12px] text-[28px] font-semibold tabular-nums"
          style={{ backgroundColor: mood?.color, color: moodInk(entry.mood_score) }}
        >
          {entry.mood_score}
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-[26px] leading-none text-text">{entry.mood_label}</p>
          <p className="mt-1.5 text-[13px] text-text-2">{mood?.description}</p>
        </div>
        <span className="shrink-0 font-mono text-[10.5px] tabular-nums text-muted">{entry.mood_score} / 10</span>
      </div>

      <div className="h-px bg-hairline" aria-hidden="true" />

      <div>
        <h3 className="mb-2.5 text-[11.5px] text-muted">Journal</h3>
        {entry.notes ? (
          <p className="whitespace-pre-wrap break-words font-display text-[20px] leading-[1.75] text-text/95">
            {entry.notes}
          </p>
        ) : (
          <p className="text-sm text-muted">No notes for this day.</p>
        )}
      </div>

      {entry.tags.length > 0 ? (
        <div>
          <h3 className="mb-2.5 text-[11.5px] text-muted">Tags</h3>
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            {entry.tags.map((tag) => (
              <span key={tag.id} className="inline-flex items-center gap-1.5 text-xs text-text-2">
                <span
                  className="inline-block h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: tag.color ?? "var(--muted)" }}
                  aria-hidden="true"
                />
                {tag.name}
              </span>
            ))}
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2 border-t border-hairline pt-5">
        <Button variant="danger-ghost" onClick={onDelete} size="sm">
          Delete
        </Button>
        <Button onClick={onEdit} size="sm" className="ml-auto">
          Edit entry
        </Button>
      </div>
      <p className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[10.5px] text-muted">
        <span>Saved {timestampLabel(entry.created_at)}</span>
        <span>Updated {timestampLabel(entry.updated_at)}</span>
      </p>
    </div>
  );
}
