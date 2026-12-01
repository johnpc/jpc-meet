import { createContext, useContext, useEffect, useMemo, useReducer, type ReactNode } from "react";
import {
  applyPrefs,
  initialLayoutState,
  layoutReducer,
  pickPrefs,
  type LayoutEvent,
  type LayoutState,
} from "./layoutMachine";
import { loadLayoutPrefs, saveLayoutPrefs } from "./layoutStorage";

export interface LayoutContextValue {
  layout: LayoutState;
  dispatch: (event: LayoutEvent) => void;
}

const LayoutContext = createContext<LayoutContextValue | null>(null);

export function LayoutProvider({ children }: { children: ReactNode }): JSX.Element {
  const [layout, dispatch] = useReducer(layoutReducer, initialLayoutState, (s) =>
    applyPrefs(s, loadLayoutPrefs()),
  );
  const prefs = pickPrefs(layout);
  useEffect(() => saveLayoutPrefs(prefs), [prefs.tileSize, prefs.filmstripRatio]); // eslint-disable-line react-hooks/exhaustive-deps
  const value = useMemo(() => ({ layout, dispatch }), [layout]);
  return <LayoutContext.Provider value={value}>{children}</LayoutContext.Provider>;
}

export function useLayoutContext(): LayoutContextValue {
  const ctx = useContext(LayoutContext);
  if (!ctx) throw new Error("useLayoutContext must be used within LayoutProvider");
  return ctx;
}
