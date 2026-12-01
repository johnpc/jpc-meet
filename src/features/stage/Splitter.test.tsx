import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { Splitter } from "./Splitter";

type Pointer = { clientX?: number; clientY?: number };

/** jsdom has no PointerEvent; React still routes a MouseEvent of the right type to onPointer*. */
function firePointer(el: HTMLElement, type: string, init: Pointer = {}): void {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, ...init });
  Object.defineProperty(event, "pointerId", { value: 1 });
  act(() => {
    el.dispatchEvent(event);
  });
}

function renderSplitter(orientation: "vertical" | "horizontal", extent = 1000): { el: HTMLElement; onChange: ReturnType<typeof vi.fn> } {
  const onChange = vi.fn();
  render(<Splitter orientation={orientation} ratio={0.3} extent={extent} onChange={onChange} />);
  const el = screen.getByTestId("splitter");
  Object.defineProperty(el, "setPointerCapture", { value: vi.fn(), configurable: true });
  return { el, onChange };
}

describe("Splitter", () => {
  it("is an accessible separator exposing the ratio range in percent", () => {
    const { el } = renderSplitter("vertical");
    expect(el).toHaveAttribute("role", "separator");
    expect(el).toHaveAttribute("aria-orientation", "vertical");
    expect(el).toHaveAttribute("aria-valuemin", "12");
    expect(el).toHaveAttribute("aria-valuemax", "45");
    expect(el).toHaveAttribute("aria-valuenow", "30");
    expect(el).toHaveAttribute("tabindex", "0");
  });

  it("drags horizontally to resize a vertical splitter; moving toward the filmstrip shrinks it", () => {
    const { el, onChange } = renderSplitter("vertical");
    firePointer(el, "pointerdown", { clientX: 500 });
    firePointer(el, "pointermove", { clientX: 600 });
    expect(onChange).toHaveBeenLastCalledWith(expect.closeTo(0.2, 5));
    firePointer(el, "pointermove", { clientX: 400 });
    expect(onChange).toHaveBeenLastCalledWith(expect.closeTo(0.4, 5));
    firePointer(el, "pointerup");
    firePointer(el, "pointermove", { clientX: 900 });
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it("drags vertically to resize a horizontal splitter and stops after pointer cancel", () => {
    const { el, onChange } = renderSplitter("horizontal", 500);
    firePointer(el, "pointerdown", { clientY: 100 });
    firePointer(el, "pointermove", { clientY: 150 });
    expect(onChange).toHaveBeenLastCalledWith(expect.closeTo(0.2, 5));
    firePointer(el, "pointercancel");
    firePointer(el, "pointermove", { clientY: 300 });
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("ignores pointer movement before a drag starts", () => {
    const { el, onChange } = renderSplitter("vertical");
    firePointer(el, "pointermove", { clientX: 600 });
    expect(onChange).not.toHaveBeenCalled();
  });

  it("ignores drags while the stage has no measured extent", () => {
    const { el, onChange } = renderSplitter("vertical", 0);
    firePointer(el, "pointerdown", { clientX: 500 });
    firePointer(el, "pointermove", { clientX: 600 });
    expect(onChange).not.toHaveBeenCalled();
  });

  it("nudges the ratio with the arrow keys matching its orientation", () => {
    const vertical = renderSplitter("vertical");
    expect(fireEvent.keyDown(vertical.el, { key: "ArrowLeft" })).toBe(false);
    expect(vertical.onChange).toHaveBeenLastCalledWith(expect.closeTo(0.32, 5));
    expect(fireEvent.keyDown(vertical.el, { key: "ArrowRight" })).toBe(false);
    expect(vertical.onChange).toHaveBeenLastCalledWith(expect.closeTo(0.28, 5));
    expect(fireEvent.keyDown(vertical.el, { key: "ArrowUp" })).toBe(true);
    expect(vertical.onChange).toHaveBeenCalledTimes(2);
  });

  it("uses up/down for a horizontal splitter and leaves other keys alone", () => {
    const { el, onChange } = renderSplitter("horizontal");
    fireEvent.keyDown(el, { key: "ArrowUp" });
    expect(onChange).toHaveBeenLastCalledWith(expect.closeTo(0.32, 5));
    fireEvent.keyDown(el, { key: "ArrowDown" });
    expect(onChange).toHaveBeenLastCalledWith(expect.closeTo(0.28, 5));
    expect(fireEvent.keyDown(el, { key: "Tab" })).toBe(true);
    expect(onChange).toHaveBeenCalledTimes(2);
  });
});
