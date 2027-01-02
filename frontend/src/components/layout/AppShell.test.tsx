import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AppShell, NAV_ITEMS } from "./AppShell";
import { DataProvider } from "@/components/providers/DataProvider";
import { EntryModalProvider } from "@/components/providers/EntryModalProvider";
import { SettingsProvider } from "@/components/providers/SettingsProvider";
import { ToastProvider } from "@/components/providers/ToastProvider";

vi.mock("next/navigation", () => ({
  usePathname: () => "/monthly",
}));

function renderShell() {
  return render(
    <SettingsProvider>
      <ToastProvider>
        <DataProvider>
          <EntryModalProvider>
            <AppShell>
              <h1>Page content</h1>
            </AppShell>
          </EntryModalProvider>
        </DataProvider>
      </ToastProvider>
    </SettingsProvider>,
  );
}

describe("AppShell navigation", () => {
  it("shows all navigation items and marks the current page", () => {
    renderShell();
    const navs = screen.getAllByRole("navigation", { name: "Main navigation" });
    expect(navs.length).toBeGreaterThanOrEqual(1);
    const links = within(navs[0]).getAllByRole("link");
    expect(links.map((link) => link.textContent?.trim())).toEqual(NAV_ITEMS.map((item) => item.label));
    expect(within(navs[0]).getByRole("link", { name: /Monthly/ })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("heading", { name: "Page content" })).toBeInTheDocument();
  });

  it("uses bottom navigation and opens additional sections from More", async () => {
    const user = userEvent.setup();
    renderShell();
    const bottomNav = screen.getByRole("navigation", { name: "Bottom navigation" });
    expect(within(bottomNav).getByRole("link", { name: "Home" })).toHaveAttribute("href", "/");
    expect(within(bottomNav).getByRole("link", { name: "Tasks" })).toHaveAttribute("href", "/tasks");
    expect(within(bottomNav).getByRole("link", { name: "Productivity" })).toHaveAttribute("href", "/productivity");
    expect(within(bottomNav).getByRole("link", { name: "Year" })).toHaveAttribute("href", "/yearly");
    expect(within(bottomNav).getByRole("link", { name: "Journal" })).toHaveAttribute("href", "/journal");
    expect(screen.queryByRole("button", { name: "Open navigation" })).not.toBeInTheDocument();

    const moreButton = within(bottomNav).getByRole("button", { name: "More sections" });
    expect(moreButton).toHaveAttribute("aria-expanded", "false");
    await user.click(moreButton);
    expect(moreButton).toHaveAttribute("aria-expanded", "true");

    const dialog = screen.getByRole("dialog", { name: "More sections" });
    const extraLinks = within(dialog).getAllByRole("link");
    expect(extraLinks).toHaveLength(NAV_ITEMS.length - 5);
    expect(within(dialog).queryByRole("link", { name: "Tasks" })).not.toBeInTheDocument();
    expect(within(dialog).getByRole("link", { name: "Insights" })).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "More sections" })).not.toBeInTheDocument();
  });
});
