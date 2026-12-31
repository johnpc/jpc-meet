import { describe, expect, it } from "vitest";
import { act, fireEvent, screen } from "@testing-library/react";
import { LayoutProbe, LayoutSeed, readLayout } from "../../test/layout";
import { connectFakeMeeting, fakeStore, renderInMeeting, renameCalls } from "../../test/meeting";
import type { LayoutEvent } from "../layout/layoutMachine";
import type { StageTile } from "./stageTiles";
import { Tile } from "./Tile";

const ada: StageTile = { key: "attendee:a", kind: "attendee", name: "Ada", attendeeId: "attendee-1", tileId: null, isSharing: false, paused: false };
const me: StageTile = { key: "local", kind: "local", name: "Me", attendeeId: "attendee-local", tileId: null, isSharing: false, paused: false };
const screenTile: StageTile = { key: "content", kind: "content", name: "Ada's screen", attendeeId: "attendee-1", tileId: 9, isSharing: true, paused: false };

type Props = Partial<Parameters<typeof Tile>[0]>;

function renderTile(props: Props = {}, events: LayoutEvent[] = []): HTMLElement {
  connectFakeMeeting();
  renderInMeeting(
    <>
      <LayoutSeed keys={["local", "attendee:a", "attendee:b"]} events={events} />
      <LayoutProbe />
      <Tile tile={ada} index={1} count={3} isSpotlight={false} variant="grid" {...props} />
    </>,
  );
  return screen.getByTestId("stage-tile");
}

describe("Tile", () => {
  it("is a focusable, labelled group carrying its key and kind", () => {
    const tile = renderTile();
    expect(tile).toHaveAttribute("role", "group");
    expect(tile).toHaveAttribute("tabindex", "0");
    expect(tile).toHaveAttribute("aria-label", "Ada");
    expect(tile).toHaveAttribute("data-tile-key", "attendee:a");
    expect(tile).toHaveAttribute("data-tile-kind", "attendee");
    expect(tile.className).toBe("tile tile--grid tile--attendee");
  });

  it("marks the pinned tile in its label and classes", () => {
    const tile = renderTile({ isSpotlight: true, variant: "stage", dragState: "dragging" });
    expect(tile).toHaveAttribute("aria-label", "Ada, pinned");
    expect(tile.className).toBe("tile tile--stage tile--attendee tile--spotlight tile--dragging");
  });

  it("shows '(You)' on your own tile and a Presenting badge on a presenter", () => {
    renderTile({ tile: { ...me, isSharing: true, paused: false }, index: 0 });
    expect(document.querySelector(".tile-you")).toHaveTextContent("(You)");
    expect(screen.getByText("Presenting")).toBeInTheDocument();
  });

  it("never badges the content tile itself", () => {
    renderTile({ tile: screenTile, index: 2 });
    expect(screen.getByText("Ada's screen")).toBeInTheDocument();
    expect(screen.queryByText("Presenting")).not.toBeInTheDocument();
    expect(document.querySelector(".tile-you")).toBeNull();
  });

  it("shows a persistent Pinned chip only for an explicit user pin", () => {
    renderTile({ isSpotlight: true, variant: "stage" });
    expect(screen.getByTestId("tile-pinned")).toHaveTextContent("Pinned");
  });

  it("does not call an automatic share spotlight 'pinned'", () => {
    renderTile({ tile: screenTile, index: 2, isSpotlight: true, isPinned: false, variant: "stage" });
    expect(screen.queryByTestId("tile-pinned")).not.toBeInTheDocument();
    const pin = screen.getByRole("button", { name: /^Unpin/ });
    expect(pin).toHaveAttribute("aria-pressed", "false");
  });

  it("dims a paused share and says so", () => {
    const tile = renderTile({ tile: { ...screenTile, paused: true }, index: 2 });
    expect(tile.className).toContain("tile--paused");
    expect(screen.getByTestId("tile-paused")).toHaveTextContent("Paused");
  });

  it("hides the arrange toolbar when you are alone", () => {
    renderTile({ tile: me, index: 0, count: 1 });
    expect(screen.queryByRole("toolbar")).not.toBeInTheDocument();
  });

  it("lets you rename yourself straight from your own nameplate", () => {
    renderTile({ tile: me, index: 0 });
    fireEvent.click(screen.getByRole("button", { name: "Change your name" }));
    fireEvent.change(screen.getByLabelText("Display Name"), { target: { value: "Captain" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(renameCalls).toEqual(["Captain"]);
    // The click must not have pinned the tile.
    expect(readLayout().spotlightKey).toBeNull();
  });

  it("other people's nameplates are not rename buttons", () => {
    renderTile();
    expect(screen.queryByRole("button", { name: "Change your name" })).not.toBeInTheDocument();
  });

  describe("speaking ring", () => {
    it("lights up while its attendee talks and goes dark when they mute", () => {
      const tile = renderTile();
      expect(tile).not.toHaveAttribute("data-speaking");
      act(() => fakeStore.setSpeaking("attendee-1", true));
      expect(tile.className).toBe("tile tile--grid tile--attendee tile--speaking");
      expect(tile).toHaveAttribute("data-speaking", "true");
      act(() => fakeStore.setAttendeeMuted("attendee-1", true));
      expect(tile).not.toHaveAttribute("data-speaking");
    });

    it("lights up your own tile too", () => {
      const tile = renderTile({ tile: me, index: 0 });
      act(() => fakeStore.setSpeaking("attendee-local", true));
      expect(tile).toHaveAttribute("data-speaking", "true");
    });

    it("never rings the content tile, even while the presenter talks", () => {
      const tile = renderTile({ tile: screenTile, index: 2 });
      act(() => fakeStore.setSpeaking("attendee-1", true));
      expect(tile).not.toHaveAttribute("data-speaking");
      expect(tile.className).not.toContain("tile--speaking");
    });
  });

  it("applies the inline style the layout computed", () => {
    const tile = renderTile({ style: { height: 123 } });
    expect(tile.style.height).toBe("123px");
  });

  describe("keyboard", () => {
    it("moves the tile earlier with ArrowLeft or ArrowUp", () => {
      const tile = renderTile();
      expect(fireEvent.keyDown(tile, { key: "ArrowLeft" })).toBe(false);
      expect(readLayout().order).toEqual(["attendee:a", "local", "attendee:b"]);
      fireEvent.keyDown(tile, { key: "ArrowDown" });
      fireEvent.keyDown(tile, { key: "ArrowUp" });
      expect(readLayout().order).toEqual(["attendee:a", "local", "attendee:b"]);
    });

    it("moves the tile later with ArrowRight or ArrowDown", () => {
      const tile = renderTile();
      expect(fireEvent.keyDown(tile, { key: "ArrowRight" })).toBe(false);
      expect(readLayout().order).toEqual(["local", "attendee:b", "attendee:a"]);
      fireEvent.keyDown(tile, { key: "ArrowUp" });
      fireEvent.keyDown(tile, { key: "ArrowDown" });
      expect(readLayout().order).toEqual(["local", "attendee:b", "attendee:a"]);
    });

    it("pins with Enter", () => {
      const tile = renderTile();
      expect(fireEvent.keyDown(tile, { key: "Enter" })).toBe(false);
      expect(readLayout()).toMatchObject({ mode: "spotlight", spotlightKey: "attendee:a" });
    });

    it("unpins a pinned tile with Space", () => {
      const tile = renderTile({ isSpotlight: true }, [{ type: "PIN", key: "attendee:a" }]);
      expect(readLayout().mode).toBe("spotlight");
      expect(fireEvent.keyDown(tile, { key: " " })).toBe(false);
      expect(readLayout().mode).toBe("grid");
    });

    it("ignores other keys and keys pressed inside child controls", () => {
      const tile = renderTile();
      expect(fireEvent.keyDown(tile, { key: "a" })).toBe(true);
      fireEvent.keyDown(screen.getByText("Ada"), { key: "Enter" });
      expect(readLayout()).toMatchObject({ mode: "grid", order: ["local", "attendee:a", "attendee:b"] });
    });
  });

  it("toggles the pin on double-click", () => {
    const tile = renderTile();
    fireEvent.doubleClick(tile);
    expect(readLayout()).toMatchObject({ mode: "spotlight", spotlightKey: "attendee:a" });
  });

  it("unpins a pinned tile on double-click", () => {
    const tile = renderTile({ isSpotlight: true }, [{ type: "PIN", key: "attendee:a" }]);
    expect(readLayout().mode).toBe("spotlight");
    fireEvent.doubleClick(tile);
    expect(readLayout().mode).toBe("grid");
  });

  it("spreads drag handlers onto the root element", () => {
    const tile = renderTile({
      drag: { draggable: true, onDragStart: () => {}, onDragOver: () => {}, onDragLeave: () => {}, onDrop: () => {}, onDragEnd: () => {} },
    });
    expect(tile).toHaveAttribute("draggable", "true");
  });
});
