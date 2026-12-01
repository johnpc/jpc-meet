import { useEffect } from "react";
import { screen } from "@testing-library/react";
import { useLayoutContext } from "../features/layout/LayoutContext";
import type { LayoutEvent, LayoutState } from "../features/layout/layoutMachine";

/** Renders the live layout state so tests can assert on reducer effects. */
export function LayoutProbe(): JSX.Element {
  const { layout } = useLayoutContext();
  return <pre data-testid="layout-probe">{JSON.stringify(layout)}</pre>;
}

export function readLayout(): LayoutState {
  return JSON.parse(screen.getByTestId("layout-probe").textContent ?? "{}") as LayoutState;
}

/** Registers tile keys with the layout machine (as useStageTiles would), then replays `events`. */
export function LayoutSeed({ keys, events = [] }: { keys: string[]; events?: LayoutEvent[] }): null {
  const { dispatch } = useLayoutContext();
  const joined = keys.join("|");
  const serialized = JSON.stringify(events);
  useEffect(() => {
    dispatch({ type: "TILES_CHANGED", keys: joined ? joined.split("|") : [] });
    (JSON.parse(serialized) as LayoutEvent[]).forEach(dispatch);
  }, [dispatch, joined, serialized]);
  return null;
}
