import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, screen } from "@testing-library/react";
import { FakeResizeObserver, installFakeResizeObserver, setClientSize } from "../../test/resizeObserver";
import { LayoutSeed } from "../../test/layout";
import { connectFakeMeeting, renderInMeeting } from "../../test/meeting";
import type { LayoutEvent } from "../layout/layoutMachine";
import { GridLayout } from "./GridLayout";
import type { StageTile } from "./stageTiles";

installFakeResizeObserver();

const tiles: StageTile[] = [
  { key: "local", kind: "local", name: "Me", attendeeId: "attendee-local", tileId: null, isSharing: false, paused: false },
  { key: "attendee:a", kind: "attendee", name: "Ada", attendeeId: "a", tileId: null, isSharing: false, paused: false },
  { key: "attendee:b", kind: "attendee", name: "Grace", attendeeId: "b", tileId: null, isSharing: false, paused: false },
];

function renderGrid(events: LayoutEvent[] = []): HTMLElement {
  connectFakeMeeting();
  renderInMeeting(
    <>
      <LayoutSeed keys={tiles.map((t) => t.key)} events={events} />
      <GridLayout tiles={tiles} />
    </>,
  );
  return screen.getByTestId("stage-grid");
}

function measure(grid: HTMLElement, width: number, height: number): void {
  setClientSize(grid, width, height);
  act(() => FakeResizeObserver.fireAll());
}

describe("GridLayout", () => {
  it("renders every tile in order without sizing until the stage is measured", () => {
    const grid = renderGrid();
    expect(grid).toHaveClass("stage-grid--fit");
    expect(grid).not.toHaveAttribute("style");
    expect(screen.getAllByTestId("stage-tile").map((t) => t.getAttribute("data-tile-key"))).toEqual(["local", "attendee:a", "attendee:b"]);
    expect(screen.getAllByTestId("stage-tile")[0]).not.toHaveAttribute("style");
  });

  it("fits all tiles on screen once measured, sizing columns and tile heights", () => {
    const grid = renderGrid();
    measure(grid, 1000, 600);
    expect(grid).toHaveAttribute("data-columns", "2");
    expect(grid.style.gridTemplateColumns).toBe("repeat(2, 496px)");
    expect(screen.getAllByTestId("stage-tile")[0].style.height).toBe("279px");
  });

  it("switches to taller tiles on a portrait stage", () => {
    const grid = renderGrid();
    measure(grid, 400, 900);
    expect(grid).toHaveAttribute("data-columns", "1");
    expect(grid.style.gridTemplateColumns).toBe("repeat(1, 221px)");
    const tile = screen.getAllByTestId("stage-tile")[0];
    expect(tile.style.height).toBe("294px");
    expect(tile.style.aspectRatio).toBe("auto");
  });

  it("uses fixed-width scrolling columns for a manual tile size", () => {
    const grid = renderGrid([{ type: "SET_TILE_SIZE", size: "small" }]);
    expect(grid).toHaveClass("stage-grid--scroll");
    measure(grid, 1000, 600);
    expect(grid).toHaveAttribute("data-columns", "4");
    expect(grid.style.gridTemplateColumns).toBe("repeat(4, 200px)");
  });

  it("reflects drag state on the dragged tile and the drop target", () => {
    renderGrid();
    const [me, ada] = screen.getAllByTestId("stage-tile");
    const dataTransfer = { setData: vi.fn(), getData: vi.fn(() => "local"), effectAllowed: "", dropEffect: "" };
    fireEvent.dragStart(me, { dataTransfer });
    expect(me).toHaveClass("tile--dragging");
    fireEvent.dragOver(ada, { dataTransfer });
    expect(ada).toHaveClass("tile--over");
    fireEvent.drop(ada, { dataTransfer });
    expect(screen.getAllByTestId("stage-tile").map((t) => t.getAttribute("data-tile-key"))).toEqual(["local", "attendee:a", "attendee:b"]);
    expect(me).not.toHaveClass("tile--dragging");
  });
});
