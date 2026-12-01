import { describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { createRef } from "react";
import { countOverflow, useOverflowCount } from "./useOverflowCount";

function strip(children: Array<{ start: number; size: number }>, horizontal: boolean, viewport: number): HTMLDivElement {
  const el = document.createElement("div");
  Object.defineProperty(el, horizontal ? "clientWidth" : "clientHeight", { value: viewport, configurable: true });
  for (const c of children) {
    const child = document.createElement("div");
    Object.defineProperty(child, horizontal ? "offsetLeft" : "offsetTop", { value: c.start, configurable: true });
    Object.defineProperty(child, horizontal ? "offsetWidth" : "offsetHeight", { value: c.size, configurable: true });
    el.appendChild(child);
  }
  document.body.appendChild(el);
  return el;
}

describe("countOverflow", () => {
  it("counts children that end below the visible area", () => {
    const el = strip([{ start: 0, size: 100 }, { start: 108, size: 100 }, { start: 216, size: 100 }], false, 150);
    expect(countOverflow(el, false)).toBe(2);
  });

  it("counts horizontally and honours scroll position", () => {
    const el = strip([{ start: 0, size: 100 }, { start: 108, size: 100 }, { start: 216, size: 100 }], true, 150);
    expect(countOverflow(el, true)).toBe(2);
    el.scrollLeft = 100;
    expect(countOverflow(el, true)).toBe(1);
  });

  it("is zero when everything fits", () => {
    const el = strip([{ start: 0, size: 100 }], false, 500);
    expect(countOverflow(el, false)).toBe(0);
  });
});

describe("useOverflowCount", () => {
  it("measures on mount and again on scroll", () => {
    const el = strip([{ start: 0, size: 100 }, { start: 108, size: 100 }], false, 150);
    const ref = createRef<HTMLDivElement>() as React.MutableRefObject<HTMLDivElement>;
    ref.current = el;
    const { result } = renderHook(() => useOverflowCount(ref, false, []));
    expect(result.current).toBe(1);
    act(() => {
      el.scrollTop = 100;
      el.dispatchEvent(new Event("scroll"));
    });
    expect(result.current).toBe(0);
  });

  it("stays at zero without an element", () => {
    const ref = createRef<HTMLDivElement>();
    const { result } = renderHook(() => useOverflowCount(ref, true, []));
    expect(result.current).toBe(0);
  });
});
