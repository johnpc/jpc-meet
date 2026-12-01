import { createContext, useCallback, useContext, useMemo, useReducer, type ReactNode } from "react";
import { initialPanelsState, panelsReducer, type Panel, type PanelsState } from "./panelsMachine";

export interface PanelsContextValue extends PanelsState {
  toggle: (panel: Exclude<Panel, "none">) => void;
  close: () => void;
  chatMessagesArrived: (count: number) => void;
}

const PanelsContext = createContext<PanelsContextValue | null>(null);

export function PanelsProvider({ children }: { children: ReactNode }): JSX.Element {
  const [state, dispatch] = useReducer(panelsReducer, initialPanelsState);
  const toggle = useCallback((panel: Exclude<Panel, "none">) => dispatch({ type: "TOGGLE", panel }), []);
  const close = useCallback(() => dispatch({ type: "CLOSE" }), []);
  const chatMessagesArrived = useCallback(
    (count: number) => dispatch({ type: "CHAT_MESSAGES_ARRIVED", count }),
    [],
  );
  const value = useMemo(
    () => ({ ...state, toggle, close, chatMessagesArrived }),
    [state, toggle, close, chatMessagesArrived],
  );
  return <PanelsContext.Provider value={value}>{children}</PanelsContext.Provider>;
}

export function usePanels(): PanelsContextValue {
  const ctx = useContext(PanelsContext);
  if (!ctx) throw new Error("usePanels must be used within PanelsProvider");
  return ctx;
}
