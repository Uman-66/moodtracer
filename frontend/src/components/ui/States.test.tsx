import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { EmptyState, ErrorBlock, LoadingBlock } from "./States";

describe("Loading, error and empty states", () => {
  it("shows a polite loading status", () => {
    render(<LoadingBlock label="Loading days…" />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading days…");
  });

  it("shows an error alert with a retry action", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    render(<ErrorBlock message="Network is down" onRetry={onRetry} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Network is down");
    await user.click(screen.getByRole("button", { name: /Try again/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("shows an empty state with its action", () => {
    render(<EmptyState title="Nothing here" description="Add your first day." />);
    expect(screen.getByText("Nothing here")).toBeInTheDocument();
    expect(screen.getByText("Add your first day.")).toBeInTheDocument();
  });
});
