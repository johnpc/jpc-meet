import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { LayoutProvider, useLayoutContext } from "../layout/LayoutContext";
import { LayoutSeed } from "../../test/layout";
import { useDragReorder } from "./useDragReorder";

const MIME = "application/x-jpc-meet-tile";

function Board(): JSX.Element {
  const { dragging, over, handlersFor } = useDragReorder();
  const { layout } = useLayoutContext();
  return (
    <div>
      <output data-testid="drag">{`${dragging ?? "-"}|${over ?? "-"}`}</output>
      <output data-testid="order">{layout.order.join(",")}</output>
      {layout.order.map((key) => (
        <div key={key} data-testid={`item-${key}`} {...handlersFor(key)}>
          {key}
        </div>
      ))}
    </div>
  );
}

function makeTransfer(payload = "a"): { setData: ReturnType<typeof vi.fn>; getData: ReturnType<typeof vi.fn>; effectAllowed: string; dropEffect: string } {
  return { setData: vi.fn(), getData: vi.fn(() => payload), effectAllowed: "", dropEffect: "" };
}

function setup(): { item: (k: string) => HTMLElement; drag: () => string; order: () => string } {
  render(
    <LayoutProvider>
      <LayoutSeed keys={["a", "b", "c"]} />
      <Board />
    </LayoutProvider>,
  );
  return {
    item: (k) => screen.getByTestId(`item-${k}`),
    drag: () => screen.getByTestId("drag").textContent ?? "",
    order: () => screen.getByTestId("order").textContent ?? "",
  };
}

describe("useDragReorder", () => {
  it("marks every tile draggable and records the tile being dragged", () => {
    const { item, drag } = setup();
    expect(item("a")).toHaveAttribute("draggable", "true");
    const dataTransfer = makeTransfer();
    fireEvent.dragStart(item("a"), { dataTransfer });
    expect(drag()).toBe("a|-");
    expect(dataTransfer.setData).toHaveBeenCalledWith(MIME, "a");
    expect(dataTransfer.effectAllowed).toBe("move");
  });

  it("highlights the tile under the pointer and allows the drop there", () => {
    const { item, drag } = setup();
    fireEvent.dragStart(item("a"), { dataTransfer: makeTransfer() });
    const dataTransfer = makeTransfer();
    const allowed = fireEvent.dragOver(item("b"), { dataTransfer });
    expect(allowed).toBe(false);
    expect(dataTransfer.dropEffect).toBe("move");
    expect(drag()).toBe("a|b");
  });

  it("does not highlight the dragged tile itself or anything when nothing is dragged", () => {
    const { item, drag } = setup();
    expect(fireEvent.dragOver(item("b"), { dataTransfer: makeTransfer() })).toBe(true);
    expect(drag()).toBe("-|-");
    fireEvent.dragStart(item("a"), { dataTransfer: makeTransfer() });
    expect(fireEvent.dragOver(item("a"), { dataTransfer: makeTransfer() })).toBe(true);
    expect(drag()).toBe("a|-");
  });

  it("clears the highlight only when leaving the highlighted tile", () => {
    const { item, drag } = setup();
    fireEvent.dragStart(item("a"), { dataTransfer: makeTransfer() });
    fireEvent.dragOver(item("b"), { dataTransfer: makeTransfer() });
    fireEvent.dragLeave(item("c"));
    expect(drag()).toBe("a|b");
    fireEvent.dragLeave(item("b"));
    expect(drag()).toBe("a|-");
  });

  it("reorders on drop using the transferred key and resets its state", () => {
    const { item, drag, order } = setup();
    fireEvent.dragStart(item("a"), { dataTransfer: makeTransfer("a") });
    fireEvent.dragOver(item("c"), { dataTransfer: makeTransfer("a") });
    fireEvent.drop(item("c"), { dataTransfer: makeTransfer("a") });
    expect(order()).toBe("b,c,a");
    expect(drag()).toBe("-|-");
  });

  it("falls back to the tracked drag source when the transfer carries no key", () => {
    const { item, order } = setup();
    fireEvent.dragStart(item("c"), { dataTransfer: makeTransfer("") });
    fireEvent.drop(item("a"), { dataTransfer: makeTransfer("") });
    expect(order()).toBe("c,a,b");
  });

  it("ignores drops onto the source tile or with no source at all", () => {
    const { item, order } = setup();
    fireEvent.drop(item("b"), { dataTransfer: makeTransfer("") });
    expect(order()).toBe("a,b,c");
    fireEvent.dragStart(item("b"), { dataTransfer: makeTransfer("b") });
    fireEvent.drop(item("b"), { dataTransfer: makeTransfer("b") });
    expect(order()).toBe("a,b,c");
  });

  it("resets when a drag ends without a drop", () => {
    const { item, drag } = setup();
    fireEvent.dragStart(item("a"), { dataTransfer: makeTransfer() });
    fireEvent.dragOver(item("b"), { dataTransfer: makeTransfer() });
    fireEvent.dragEnd(item("a"));
    expect(drag()).toBe("-|-");
  });
});
