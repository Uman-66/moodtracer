"use client";

import type { ReactNode } from "react";
import { Theme } from "@astryxdesign/core/theme";
import { defaultThemeSlug, themes } from "@/astryx-themes";
import { DataProvider } from "./DataProvider";
import { EntryModalProvider } from "./EntryModalProvider";
import { SettingsProvider, useSettings } from "./SettingsProvider";
import { ToastProvider } from "./ToastProvider";

function ThemedProviders({ children }: { children: ReactNode }) {
  const { appearance } = useSettings();

  return (
    <Theme theme={themes[defaultThemeSlug]} mode={appearance}>
      <ToastProvider>
        <DataProvider>
          <EntryModalProvider>{children}</EntryModalProvider>
        </DataProvider>
      </ToastProvider>
    </Theme>
  );
}

export function Providers({ children }: { children: ReactNode }) {
  return (
    <SettingsProvider>
      <ThemedProviders>{children}</ThemedProviders>
    </SettingsProvider>
  );
}
