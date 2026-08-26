import { createContext, useCallback, useContext, useMemo, useState } from 'react';

const SidebarContext = createContext(null);

export function SidebarProvider({ children }) {
  const [expanded, setExpandedState] = useState(false);
  const toggle = useCallback(() => setExpandedState((p) => !p), []);
  const open = useCallback(() => setExpandedState(true), []);
  const close = useCallback(() => setExpandedState(false), []);

  const value = useMemo(
    () => ({ expanded, toggle, open, close }),
    [expanded, toggle, open, close],
  );

  return (
    <SidebarContext.Provider value={value}>{children}</SidebarContext.Provider>
  );
}

export function useSidebar() {
  const ctx = useContext(SidebarContext);
  if (!ctx) {
    throw new Error('useSidebar must be used within SidebarProvider');
  }
  return ctx;
}
