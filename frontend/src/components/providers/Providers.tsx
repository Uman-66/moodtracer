"use client";

import type { ReactNode } from "react";
import { DataProvider } from "./DataProvider";
import { EntryModalProvider } from "./EntryModalProvider";
import { SettingsProvider } from "./SettingsProvider";
import { ToastProvider } from "./ToastProvider";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <SettingsProvider>
      <ToastProvider>
        <DataProvider>
          <EntryModalProvider>{children}</EntryModalProvider>
        </DataProvider>
      </ToastProvider>
    </SettingsProvider>
  );
}
