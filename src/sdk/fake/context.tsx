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

let currentScenario: ScenarioName | null = null;

/** The scenario the provider booted with; the URL query may be gone by the time the backend is called. */
export function getFakeScenario(): ScenarioName {
  return currentScenario ?? parseScenario(window.location.search);
}

export function FakeMeetingProvider({ children }: { children: ReactNode }): JSX.Element {
  const value = useMemo(() => {
    const scenario = parseScenario(window.location.search);
    currentScenario = scenario;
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
