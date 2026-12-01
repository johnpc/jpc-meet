import { createContext, useContext, useMemo, type ReactNode } from "react";

interface RenameContextValue {
  /** The name everyone sees for you. */
  name: string;
  /** Change it; sanitizes and broadcasts to peers. */
  rename: (newName: string) => void;
}

const RenameContext = createContext<RenameContextValue | null>(null);

export function RenameProvider({
  name,
  onRename,
  children,
}: {
  name: string;
  onRename: (newName: string) => void;
  children: ReactNode;
}): JSX.Element {
  const value = useMemo(() => ({ name, rename: onRename }), [name, onRename]);
  return <RenameContext.Provider value={value}>{children}</RenameContext.Provider>;
}

export function useRename(): RenameContextValue {
  const ctx = useContext(RenameContext);
  if (!ctx) throw new Error("useRename must be used within RenameProvider");
  return ctx;
}
