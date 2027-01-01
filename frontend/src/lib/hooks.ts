"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { errorMessage } from "./api";
import { todayISO } from "./dates";
import { useDataVersion } from "@/components/providers/DataProvider";

export interface ApiState<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
  reload: () => void;
}

interface InternalState<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
}

/**
 * Small data hook. Refetches when the global data version changes, so every
 * page stays in sync after a create/update/delete/import. A background refresh
 * keeps the current data on screen; only a new query shows the loading state.
 */
export function useApi<T>(fetcher: () => Promise<T>, deps: unknown[]): ApiState<T> {
  const version = useDataVersion();
  const [state, setState] = useState<InternalState<T>>({ data: null, error: null, loading: true });
  const [tick, setTick] = useState(0);
  const depsKey = JSON.stringify(deps);
  const lastKey = useRef<string | null>(null);

  useEffect(() => {
    let alive = true;
    const newQuery = lastKey.current !== depsKey;
    lastKey.current = depsKey;
    setState((prev) =>
      newQuery
        ? { data: null, error: null, loading: true }
        : { data: prev.data, error: null, loading: prev.data === null },
    );
    fetcher()
      .then((result) => {
        if (alive) setState({ data: result, error: null, loading: false });
      })
      .catch((err: unknown) => {
        if (alive) setState((prev) => ({ data: prev.data, error: errorMessage(err), loading: false }));
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [depsKey, version, tick]);

  const reload = useCallback(() => setTick((value) => value + 1), []);
  return { data: state.data, error: state.error, loading: state.loading, reload };
}

/** Today's local date, resolved on the client so server and browser never disagree. */
export function useToday(): string | null {
  const [today, setToday] = useState<string | null>(null);
  useEffect(() => {
    setToday(todayISO());
    let timer: ReturnType<typeof setInterval> | null = null;
    const startTimer = () => {
      if (timer !== null) return;
      timer = setInterval(() => setToday(todayISO()), 300_000);
    };
    const stopTimer = () => {
      if (timer !== null) {
        clearInterval(timer);
        timer = null;
      }
    };
    const onVisibility = () => {
      if (document.hidden) {
        stopTimer();
      } else {
        setToday(todayISO());
        startTimer();
      }
    };
    if (!document.hidden) startTimer();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stopTimer();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);
  return today;
}

export function useDebounced<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}
