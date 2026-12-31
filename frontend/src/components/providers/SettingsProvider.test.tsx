import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { SettingsProvider, useSettings } from "./SettingsProvider";

const STORAGE_KEY = "moodtracer.settings.v1";

function AppearanceProbe() {
  const { appearance, setAppearance } = useSettings();
  return (
    <>
      <output aria-label="Appearance">{appearance}</output>
      <button type="button" onClick={() => setAppearance("dark")}>Set dark</button>
    </>
  );
}

describe("SettingsProvider appearance", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.dataset.theme = "dark";
  });

  it("loads and persists the selected appearance mode", async () => {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ defaultView: "monthly", weekStart: "monday", appearance: "light" }),
    );

    render(
      <SettingsProvider>
        <AppearanceProbe />
      </SettingsProvider>,
    );

    await waitFor(() => expect(screen.getByLabelText("Appearance")).toHaveTextContent("light"));
    expect(document.documentElement).toHaveAttribute("data-theme", "light");

    fireEvent.click(screen.getByRole("button", { name: "Set dark" }));

    await waitFor(() => {
      expect(document.documentElement).toHaveAttribute("data-theme", "dark");
      expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "{}").appearance).toBe("dark");
    });
  });
});
