"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

interface DataContextValue {
  version: number;
  refresh: () => void;
}

const DataContext = createContext<DataContextValue>({ version: 0, refresh: () => undefined });

export function DataProvider({ children }: { children: ReactNode }) {
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => setVersion((value) => value + 1), []);
  const value = useMemo(() => ({ version, refresh }), [version, refresh]);
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useDataVersion(): number {
  return useContext(DataContext).version;
}

export function useRefreshData(): () => void {
  return useContext(DataContext).refresh;
}
