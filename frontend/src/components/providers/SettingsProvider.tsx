"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { AppearanceMode, DefaultView, WeekStart } from "@/lib/types";

const STORAGE_KEY = "moodtracer.settings.v1";

interface SettingsState {
  defaultView: DefaultView;
  weekStart: WeekStart;
  appearance: AppearanceMode;
}

const DEFAULTS: SettingsState = { defaultView: "monthly", weekStart: "monday", appearance: "dark" };

interface SettingsContextValue extends SettingsState {
  setDefaultView: (view: DefaultView) => void;
  setWeekStart: (weekStart: WeekStart) => void;
  setAppearance: (appearance: AppearanceMode) => void;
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
      appearance: parsed.appearance === "light" || parsed.appearance === "dark" ? parsed.appearance : DEFAULTS.appearance,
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
    document.documentElement.dataset.theme = settings.appearance;
    document.documentElement.style.colorScheme = settings.appearance;
    const themeColor = getComputedStyle(document.documentElement).getPropertyValue("--theme-color").trim();
    if (themeColor) document.querySelector('meta[name="theme-color"]')?.setAttribute("content", themeColor);
  }, [settings.appearance, loaded]);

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
  const setAppearance = useCallback(
    (appearance: AppearanceMode) => setSettings((prev) => ({ ...prev, appearance })),
    [],
  );

  const value = useMemo<SettingsContextValue>(
    () => ({ ...settings, setDefaultView, setWeekStart, setAppearance }),
    [settings, setDefaultView, setWeekStart, setAppearance],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsContextValue {
  const context = useContext(SettingsContext);
  if (!context) throw new Error("useSettings must be used inside SettingsProvider");
  return context;
}
