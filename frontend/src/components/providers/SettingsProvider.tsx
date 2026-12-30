"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { DefaultView, WeekStart } from "@/lib/types";

const STORAGE_KEY = "moodtracer.settings.v1";

interface SettingsState {
  defaultView: DefaultView;
  weekStart: WeekStart;
}

const DEFAULTS: SettingsState = { defaultView: "monthly", weekStart: "monday" };

interface SettingsContextValue extends SettingsState {
  setDefaultView: (view: DefaultView) => void;
  setWeekStart: (weekStart: WeekStart) => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

function readStored(): SettingsState {
  if (typeof window === "undefined") return DEFAULTS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULTS;
    const parsed = JSON.parse(raw) as Partial<SettingsState>;
    return {
      defaultView: ["daily", "weekly", "monthly", "yearly"].includes(parsed.defaultView as string)
        ? (parsed.defaultView as DefaultView)
        : DEFAULTS.defaultView,
      weekStart: ["monday", "sunday"].includes(parsed.weekStart as string) ? (parsed.weekStart as WeekStart) : DEFAULTS.weekStart,
    };
  } catch {
    return DEFAULTS;
  }
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<SettingsState>(DEFAULTS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setSettings(readStored());
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Storage can be blocked (private mode). Preferences then last for the session only.
    }
  }, [settings, loaded]);

  const setDefaultView = useCallback((defaultView: DefaultView) => setSettings((prev) => ({ ...prev, defaultView })), []);
  const setWeekStart = useCallback((weekStart: WeekStart) => setSettings((prev) => ({ ...prev, weekStart })), []);

  const value = useMemo<SettingsContextValue>(
    () => ({ ...settings, setDefaultView, setWeekStart }),
    [settings, setDefaultView, setWeekStart],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsContextValue {
  const context = useContext(SettingsContext);
  if (!context) throw new Error("useSettings must be used inside SettingsProvider");
  return context;
}
