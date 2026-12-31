import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Tabs } from "./Tabs";

describe("Tabs", () => {
  it("exposes tab semantics and changes selection with keyboard navigation", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <Tabs
        options={[
          { value: 7, label: "7 days" },
          { value: 30, label: "30 days" },
          { value: 90, label: "90 days" },
        ]}
        value={30}
        onChange={onChange}
        ariaLabel="Trend period"
        idPrefix="trend"
        panelId="trend-panel"
      />,
    );

    const tabList = screen.getByRole("tablist", { name: "Trend period" });
    expect(within(tabList).getAllByRole("tab")).toHaveLength(3);
    expect(screen.getByRole("tab", { name: "30 days" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "7 days" })).toHaveAttribute("aria-controls", "trend-panel");

    screen.getByRole("tab", { name: "30 days" }).focus();
    await user.keyboard("{ArrowRight}");
    expect(onChange).toHaveBeenCalledWith(90);
    expect(screen.getByRole("tab", { name: "90 days" })).toHaveFocus();
  });
});
