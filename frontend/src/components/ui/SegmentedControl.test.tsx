import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { SegmentedControl } from "./SegmentedControl";

const OPTIONS = [
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
];

function Harness() {
  const [value, setValue] = useState("daily");
  return <SegmentedControl options={OPTIONS} value={value} onChange={setValue} ariaLabel="View" />;
}

describe("SegmentedControl keyboard support", () => {
  it("uses a roving tab stop and changes the radio with arrow keys", () => {
    render(<Harness />);
    const daily = screen.getByRole("radio", { name: "Daily" });
    const weekly = screen.getByRole("radio", { name: "Weekly" });
    const monthly = screen.getByRole("radio", { name: "Monthly" });

    expect(daily).toHaveAttribute("tabindex", "0");
    expect(weekly).toHaveAttribute("tabindex", "-1");
    expect(monthly).toHaveAttribute("tabindex", "-1");

    daily.focus();
    fireEvent.keyDown(daily, { key: "ArrowRight" });
    expect(weekly).toHaveAttribute("aria-checked", "true");
    expect(weekly).toHaveFocus();
    expect(daily).toHaveAttribute("tabindex", "-1");

    fireEvent.keyDown(weekly, { key: "ArrowLeft" });
    expect(daily).toHaveAttribute("aria-checked", "true");
    expect(daily).toHaveFocus();
  });
});
