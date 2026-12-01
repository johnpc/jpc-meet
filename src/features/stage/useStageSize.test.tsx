import { afterEach, describe, expect, it } from "vitest";
import { act, render, renderHook, screen } from "@testing-library/react";
import { useRef } from "react";
import { FakeResizeObserver, setClientSize } from "../../test/resizeObserver";
import { useStageSize } from "./useStageSize";

function Measured(): JSX.Element {
  const ref = useRef<HTMLDivElement>(null);
  const { width, height } = useStageSize(ref);
  return <div ref={ref} data-testid="box">{`${width}x${height}`}</div>;
}

function installObserver(): void {
  FakeResizeObserver.instances = [];
  Object.defineProperty(globalThis, "ResizeObserver", { value: FakeResizeObserver, configurable: true, writable: true });
}

describe("useStageSize", () => {
  afterEach(() => {
    Reflect.deleteProperty(globalThis, "ResizeObserver");
  });

  it("reports 0x0 for an unmeasured element when the browser has no ResizeObserver", () => {
    render(<Measured />);
    expect(screen.getByTestId("box")).toHaveTextContent("0x0");
  });

  it("does nothing when the ref has no element", () => {
    installObserver();
    const { result } = renderHook(() => useStageSize({ current: null }));
    expect(result.current).toEqual({ width: 0, height: 0 });
    expect(FakeResizeObserver.instances).toHaveLength(0);
  });

  it("re-measures the content box whenever the observer fires and keeps state stable for equal sizes", () => {
    installObserver();
    render(<Measured />);
    const box = screen.getByTestId("box");
    expect(FakeResizeObserver.instances).toHaveLength(1);
    expect(FakeResizeObserver.instances[0].observed).toEqual([box]);

    setClientSize(box, 800, 600);
    act(() => FakeResizeObserver.fireAll());
    expect(box).toHaveTextContent("800x600");

    act(() => FakeResizeObserver.fireAll());
    expect(box).toHaveTextContent("800x600");

    setClientSize(box, 1024, 600);
    act(() => FakeResizeObserver.fireAll());
    expect(box).toHaveTextContent("1024x600");
  });

  it("disconnects the observer on unmount", () => {
    installObserver();
    const { unmount } = render(<Measured />);
    unmount();
    expect(FakeResizeObserver.instances[0].disconnected).toBe(true);
  });
});
