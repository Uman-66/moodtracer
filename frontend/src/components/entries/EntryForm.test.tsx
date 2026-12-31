import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { EntryPayload, Tag } from "@/lib/types";
import { EntryForm, type EntryFormValues } from "./EntryForm";

const emptyInitial: EntryFormValues = {
  entry_date: "2026-12-30",
  mood_score: null,
  title: "",
  notes: "",
  tag_ids: [],
};

async function createTag(name: string): Promise<Tag> {
  return { id: `tag-${name}`, name, color: null, created_at: "2026-12-30T00:00:00Z" };
}

describe("EntryForm", () => {
  it("requires a mood score before saving", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<EntryForm initial={emptyInitial} tags={[]} onCreateTag={createTag} onSubmit={onSubmit} onCancel={() => undefined} />);

    const save = screen.getByRole("button", { name: "Save permanently" });
    expect(save).toBeDisabled();
    expect(screen.getByText(/Choose a mood score to save/i)).toBeInTheDocument();

    await user.click(screen.getByRole("radio", { name: "7 Good" }));
    expect(save).toBeEnabled();
  });

  it("saves a mood without any notes or title", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<EntryForm initial={emptyInitial} tags={[]} onCreateTag={createTag} onSubmit={onSubmit} onCancel={() => undefined} />);

    await user.click(screen.getByRole("radio", { name: "6 Okay" }));
    await user.click(screen.getByRole("button", { name: "Save permanently" }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    const payload = onSubmit.mock.calls[0][0] as EntryPayload;
    expect(payload).toEqual({
      entry_date: "2026-12-30",
      mood_score: 6,
      title: null,
      notes: null,
      tag_ids: [],
    });
  });

  it("adds multiline notes, a title and a new tag", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(
      <EntryForm
        initial={emptyInitial}
        tags={[{ id: "t1", name: "Work", color: null, created_at: "", entry_count: 2 }]}
        onCreateTag={vi.fn(createTag)}
        onSubmit={onSubmit}
        onCancel={() => undefined}
      />,
    );

    await user.click(screen.getByRole("radio", { name: "9 Excellent" }));
    await user.type(screen.getByLabelText(/Title/i), "  Long but good day  ");
    await user.type(screen.getByLabelText(/Journal/i), "First line{enter}Second line");
    await user.click(screen.getByRole("button", { name: /Work/ }));

    await user.type(screen.getByLabelText("New tag name"), "Friends");
    await user.click(screen.getByRole("button", { name: /Add tag/i }));

    expect(await screen.findByRole("button", { name: /Friends/ })).toHaveAttribute("aria-pressed", "true");

    await user.click(screen.getByRole("button", { name: "Save permanently" }));
    const payload = onSubmit.mock.calls[0][0] as EntryPayload;
    expect(payload.mood_score).toBe(9);
    expect(payload.title).toBe("Long but good day");
    expect(payload.notes).toBe("First line\nSecond line");
    expect(payload.tag_ids).toEqual(["t1", "tag-Friends"]);
  });

  it("cancels without submitting", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    const onCancel = vi.fn();
    render(<EntryForm initial={emptyInitial} tags={[]} onCreateTag={createTag} onSubmit={onSubmit} onCancel={onCancel} />);
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
