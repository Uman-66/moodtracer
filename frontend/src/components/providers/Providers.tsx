"use client";

import type { ReactNode } from "react";
import { Theme } from "@astryxdesign/core/theme";
import { defaultThemeSlug, themes } from "@/astryx-themes";
import { DataProvider } from "./DataProvider";
import { EntryModalProvider } from "./EntryModalProvider";
import { SettingsProvider } from "./SettingsProvider";
import { ToastProvider } from "./ToastProvider";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <Theme theme={themes[defaultThemeSlug]} mode="dark">
      <SettingsProvider>
        <ToastProvider>
          <DataProvider>
            <EntryModalProvider>{children}</EntryModalProvider>
          </DataProvider>
        </ToastProvider>
      </SettingsProvider>
    </Theme>
  );
}
