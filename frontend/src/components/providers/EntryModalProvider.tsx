"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { api, errorMessage } from "@/lib/api";
import type { Entry } from "@/lib/types";
import { EntryDialog, type EntryModalState } from "@/components/entries/EntryDialog";
import { useToast } from "./ToastProvider";

interface EntryModalContextValue {
  openCreate: (date: string) => void;
  openForDate: (date: string) => Promise<void>;
  openEdit: (entry: Entry) => void;
  openView: (entry: Entry) => void;
  close: () => void;
}

const EntryModalContext = createContext<EntryModalContextValue | null>(null);

export function EntryModalProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<EntryModalState | null>(null);
  const requestId = useRef(0);
  const { toast } = useToast();

  const openCreate = useCallback((date: string) => {
    requestId.current += 1;
    setState({ mode: "create", date });
  }, []);

  const openEdit = useCallback((entry: Entry) => {
    requestId.current += 1;
    setState({ mode: "edit", entry });
  }, []);

  const openView = useCallback((entry: Entry) => {
    requestId.current += 1;
    setState({ mode: "view", entry });
  }, []);

  /**
   * Calendar click: an existing day opens its details (with an Edit button);
   * an empty day opens a new check-in form.
   */
  const openForDate = useCallback(
    async (date: string) => {
      const id = ++requestId.current;
      setState({ mode: "loading", date });
      try {
        const entry = await api.getEntryByDate(date);
        if (requestId.current !== id) return;
        setState(entry ? { mode: "view", entry } : { mode: "create", date });
      } catch (error) {
        if (requestId.current !== id) return;
        setState(null);
        toast(errorMessage(error), "error");
      }
    },
    [toast],
  );

  const close = useCallback(() => {
    requestId.current += 1;
    setState(null);
  }, []);

  const value = useMemo<EntryModalContextValue>(
    () => ({ openCreate, openForDate, openEdit, openView, close }),
    [openCreate, openForDate, openEdit, openView, close],
  );

  return (
    <EntryModalContext.Provider value={value}>
      {children}
      {state ? <EntryDialog state={state} onClose={close} onSwitchToEdit={openEdit} /> : null}
    </EntryModalContext.Provider>
  );
}

export function useEntryModal(): EntryModalContextValue {
  const context = useContext(EntryModalContext);
  if (!context) throw new Error("useEntryModal must be used inside EntryModalProvider");
  return context;
}
