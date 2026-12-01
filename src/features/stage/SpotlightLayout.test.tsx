import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, screen, within } from "@testing-library/react";
import { FakeResizeObserver, installFakeResizeObserver, setClientSize } from "../../test/resizeObserver";
import { LayoutProbe, LayoutSeed, readLayout } from "../../test/layout";
import { connectFakeMeeting, renderInMeeting } from "../../test/meeting";
import { SpotlightLayout } from "./SpotlightLayout";
import type { StageTile } from "./stageTiles";

installFakeResizeObserver();

const tiles: StageTile[] = [
  { key: "local", kind: "local", name: "Me", attendeeId: "attendee-local", tileId: null, isSharing: false, paused: false },
  { key: "attendee:a", kind: "attendee", name: "Ada", attendeeId: "a", tileId: null, isSharing: false, paused: false },
  { key: "attendee:b", kind: "attendee", name: "Grace", attendeeId: "b", tileId: null, isSharing: false, paused: false },
];

function renderSpotlight(spotlightKey: string, visible: StageTile[] = tiles): HTMLElement {
  connectFakeMeeting();
  renderInMeeting(
    <>
      <LayoutSeed keys={visible.map((t) => t.key)} events={[{ type: "PIN", key: spotlightKey }]} />
      <LayoutProbe />
      <SpotlightLayout tiles={visible} spotlightKey={spotlightKey} />
    </>,
  );
  return screen.getByTestId("stage-spotlight");
}

const keyOf = (el: HTMLElement): string | null => el.getAttribute("data-tile-key");

describe("SpotlightLayout", () => {
  it("shows the pinned tile large and the rest in a filmstrip beside a vertical splitter", () => {
    const root = renderSpotlight("attendee:a");
    const main = within(root.querySelector(".stage-main") as HTMLElement).getByTestId("stage-tile");
    expect(keyOf(main)).toBe("attendee:a");
    expect(main).toHaveClass("tile--stage", "tile--spotlight");
    const strip = within(screen.getByTestId("stage-filmstrip")).getAllByTestId("stage-tile");
    expect(strip.map(keyOf)).toEqual(["local", "attendee:b"]);
    strip.forEach((t) => expect(t).toHaveClass("tile--strip"));
    expect(screen.getByTestId("splitter")).toHaveAttribute("aria-orientation", "vertical");
    expect(root).not.toHaveClass("stage-spotlight--stacked");
    expect(root.getAttribute("style")).toContain("--filmstrip: 22%");
  });

  it("falls back to the first tile when the pinned key is not on stage", () => {
    const root = renderSpotlight("attendee:ghost");
    const main = within(root.querySelector(".stage-main") as HTMLElement).getByTestId("stage-tile");
    expect(keyOf(main)).toBe("local");
  });

  it("hides the filmstrip and splitter when there is only one tile", () => {
    const root = renderSpotlight("local", [tiles[0]]);
    expect(screen.queryByTestId("stage-filmstrip")).not.toBeInTheDocument();
    expect(screen.queryByTestId("splitter")).not.toBeInTheDocument();
    expect(root.getAttribute("style")).toContain("--filmstrip: 0%");
  });

  it("stacks the filmstrip under the stage on a narrow stage", () => {
    const root = renderSpotlight("attendee:a");
    setClientSize(root, 600, 900);
    act(() => FakeResizeObserver.fireAll());
    expect(root).toHaveClass("stage-spotlight--stacked");
    expect(screen.getByTestId("splitter")).toHaveAttribute("aria-orientation", "horizontal");
  });

  it("resizes the filmstrip through the splitter", () => {
    renderSpotlight("attendee:a");
    fireEvent.keyDown(screen.getByTestId("splitter"), { key: "ArrowLeft" });
    expect(readLayout().filmstripRatio).toBeCloseTo(0.24, 5);
    expect(screen.getByTestId("splitter")).toHaveAttribute("aria-valuenow", "24");
  });

  it("supports drag reordering within the filmstrip", () => {
    renderSpotlight("attendee:a");
    const [me, grace] = within(screen.getByTestId("stage-filmstrip")).getAllByTestId("stage-tile");
    const dataTransfer = { setData: vi.fn(), getData: vi.fn(() => "local"), effectAllowed: "", dropEffect: "" };
    fireEvent.dragStart(me, { dataTransfer });
    expect(me).toHaveClass("tile--dragging");
    fireEvent.dragOver(grace, { dataTransfer });
    expect(grace).toHaveClass("tile--over");
    fireEvent.drop(grace, { dataTransfer });
    expect(readLayout().order).toEqual(["attendee:a", "attendee:b", "local"]);
  });
});

describe("SpotlightLayout — pinned chip semantics", () => {
  const withShare: StageTile[] = [
    { key: "content", kind: "content", name: "Ada's screen", attendeeId: "a", tileId: 9, isSharing: true, paused: false },
    ...tiles,
  ];

  it("does not call an automatic share spotlight Pinned, but does after an explicit pin", () => {
    connectFakeMeeting();
    renderInMeeting(
      <>
        <LayoutSeed keys={withShare.map((t) => t.key)} />
        <LayoutProbe />
        <SpotlightLayout tiles={withShare} spotlightKey="content" />
      </>,
    );
    expect(readLayout().spotlightSource).toBe("content");
    expect(screen.queryByTestId("tile-pinned")).not.toBeInTheDocument();
    const main = within(screen.getByTestId("stage-spotlight").querySelector(".stage-main") as HTMLElement);
    expect(main.getByRole("button", { name: /^Unpin/ })).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(within(screen.getByTestId("stage-filmstrip")).getAllByRole("button", { name: /^Pin/ })[0]);
    expect(readLayout().spotlightSource).toBe("user");
  });
});
