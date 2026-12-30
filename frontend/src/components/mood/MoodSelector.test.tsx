import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import type { MoodScore } from "@/lib/types";
import { MoodSelector } from "./MoodSelector";

describe("MoodSelector", () => {
  it("renders all 10 mood options as a radio group", () => {
    render(<MoodSelector value={null} onChange={() => undefined} />);
    const group = screen.getByRole("radiogroup");
    const radios = screen.getAllByRole("radio");
    expect(group).toBeInTheDocument();
    expect(radios).toHaveLength(10);
    expect(radios[0]).toHaveAccessibleName("1 Terrible");
    expect(radios[9]).toHaveAccessibleName("10 Outstanding");
    expect(screen.getByText(/Pick a level from 1/i)).toBeInTheDocument();
  });

  it("selects a mood and shows number, label, colour and description", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { rerender, container } = render(<MoodSelector value={null} onChange={onChange} />);

    await user.click(screen.getByRole("radio", { name: "8 Very Good" }));
    expect(onChange).toHaveBeenCalledWith(8);

    rerender(<MoodSelector value={8} onChange={onChange} />);
    expect(screen.getByRole("radio", { name: "8 Very Good" })).toHaveAttribute("aria-checked", "true");
    const live = container.querySelector('[aria-live="polite"]') as HTMLElement;
    expect(live).toHaveTextContent("Very Good");
    expect(live).toHaveTextContent("Bright and uplifting");
    expect(screen.getByRole("radio", { name: "8 Very Good" })).toHaveStyle({ backgroundColor: "#66BB6A" });
  });

  it("supports arrow-key navigation with wrap-around", async () => {
    const user = userEvent.setup();
    function Controlled() {
      const [score, setScore] = useState<MoodScore | null>(5);
      return <MoodSelector value={score} onChange={setScore} />;
    }
    render(<Controlled />);

    screen.getByRole("radio", { name: "5 Below Average" }).focus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("radio", { name: "6 Okay" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: "6 Okay" })).toHaveFocus();

    await user.keyboard("{ArrowLeft}");
    expect(screen.getByRole("radio", { name: "5 Below Average" })).toHaveAttribute("aria-checked", "true");

    await user.keyboard("{End}");
    expect(screen.getByRole("radio", { name: "10 Outstanding" })).toHaveAttribute("aria-checked", "true");
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("radio", { name: "1 Terrible" })).toHaveAttribute("aria-checked", "true");
  });
});
