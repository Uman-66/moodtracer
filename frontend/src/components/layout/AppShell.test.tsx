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
  it("shows all eight navigation items and marks the current page", () => {
    renderShell();
    const navs = screen.getAllByRole("navigation", { name: "Main navigation" });
    expect(navs.length).toBeGreaterThanOrEqual(1);
    const links = within(navs[0]).getAllByRole("link");
    expect(links.map((link) => link.textContent?.trim())).toEqual(NAV_ITEMS.map((item) => item.label));
    expect(within(navs[0]).getByRole("link", { name: /Monthly/ })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("heading", { name: "Page content" })).toBeInTheDocument();
  });

  it("opens and closes the mobile navigation drawer", async () => {
    const user = userEvent.setup();
    renderShell();
    const openButton = screen.getByRole("button", { name: "Open navigation" });
    expect(openButton).toHaveAttribute("aria-expanded", "false");

    await user.click(openButton);
    expect(openButton).toHaveAttribute("aria-expanded", "true");
    const drawer = screen.getByRole("dialog", { name: "Navigation" });
    expect(within(drawer).getAllByRole("link")).toHaveLength(8);

    await user.click(within(drawer).getByRole("button", { name: "Close navigation" }));
    expect(screen.queryByRole("dialog", { name: "Navigation" })).not.toBeInTheDocument();
  });
});
