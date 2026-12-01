import { describe, expect, it } from "vitest";
import { act, render, renderHook, screen } from "@testing-library/react";
import { installMemoryLocalStorage } from "../../test/storage";
import { LayoutProbe, readLayout } from "../../test/layout";
import { LayoutProvider, useLayoutContext } from "./LayoutContext";
import { LAYOUT_PREFS_KEY } from "./layoutStorage";

const storage = installMemoryLocalStorage();

describe("LayoutProvider", () => {
  it("throws when the hook is used outside the provider", () => {
    expect(() => renderHook(() => useLayoutContext())).toThrow(/within LayoutProvider/);
  });

  it("starts from the default layout and persists the defaults", () => {
    render(
      <LayoutProvider>
        <LayoutProbe />
      </LayoutProvider>,
    );
    expect(readLayout()).toMatchObject({ mode: "grid", tileSize: "fit", order: [] });
    expect(JSON.parse(storage.current.getItem(LAYOUT_PREFS_KEY) ?? "")).toEqual({ tileSize: "fit", filmstripRatio: 0.22 });
  });

  it("restores saved tile size and filmstrip ratio on mount", () => {
    storage.current.setItem(LAYOUT_PREFS_KEY, JSON.stringify({ tileSize: "large", filmstripRatio: 0.3 }));
    render(
      <LayoutProvider>
        <LayoutProbe />
      </LayoutProvider>,
    );
    expect(readLayout()).toMatchObject({ tileSize: "large", filmstripRatio: 0.3 });
  });

  it("saves preference changes made through dispatch", () => {
    const { result } = renderHook(() => useLayoutContext(), { wrapper: LayoutProvider });
    act(() => result.current.dispatch({ type: "SET_TILE_SIZE", size: "small" }));
    act(() => result.current.dispatch({ type: "SET_FILMSTRIP_RATIO", ratio: 0.4 }));
    expect(result.current.layout.tileSize).toBe("small");
    expect(JSON.parse(storage.current.getItem(LAYOUT_PREFS_KEY) ?? "")).toEqual({ tileSize: "small", filmstripRatio: 0.4 });
  });

  it("shares one layout between all consumers", () => {
    function Pinner(): JSX.Element {
      const { dispatch } = useLayoutContext();
      return (
        <button
          onClick={() => {
            dispatch({ type: "TILES_CHANGED", keys: ["local", "attendee:a"] });
            dispatch({ type: "PIN", key: "attendee:a" });
          }}
        >
          pin
        </button>
      );
    }
    render(
      <LayoutProvider>
        <Pinner />
        <LayoutProbe />
      </LayoutProvider>,
    );
    act(() => screen.getByText("pin").click());
    expect(readLayout()).toMatchObject({ mode: "spotlight", spotlightKey: "attendee:a" });
  });
});
