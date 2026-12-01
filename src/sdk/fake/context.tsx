import { createContext, useContext, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { FakeMeetingStore, type FakeState } from "./store";
import { parseScenario, type ScenarioName } from "./scenario";
import { installFakeControls } from "./controls";

interface FakeContextValue {
  store: FakeMeetingStore;
  scenario: ScenarioName;
}

const FakeContext = createContext<FakeContextValue | null>(null);

/** Module-level singleton so the backend + window controls share one store. */
export const fakeStore = new FakeMeetingStore();

export function FakeMeetingProvider({ children }: { children: ReactNode }): JSX.Element {
  const value = useMemo(() => {
    const scenario = parseScenario(window.location.search);
    installFakeControls(fakeStore, scenario);
    return { store: fakeStore, scenario };
  }, []);
  return <FakeContext.Provider value={value}>{children}</FakeContext.Provider>;
}

export function useFakeContext(): FakeContextValue {
  const ctx = useContext(FakeContext);
  if (!ctx) throw new Error("useFakeContext must be used within FakeMeetingProvider");
  return ctx;
}

export function useFakeState(): FakeState {
  const { store } = useFakeContext();
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
}
