import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { LayoutProvider } from "../layout/LayoutContext";
import type { LayoutEvent } from "../layout/layoutMachine";
import { LayoutProbe, LayoutSeed, readLayout } from "../../test/layout";
import { TileToolbar } from "./TileToolbar";

function renderToolbar(props: Partial<Parameters<typeof TileToolbar>[0]> = {}, events: LayoutEvent[] = []): void {
  render(
    <LayoutProvider>
      <LayoutSeed keys={["local", "attendee:a", "attendee:b"]} events={events} />
      <LayoutProbe />
      <TileToolbar tileKey="attendee:a" name="Ada" isSpotlight={false} index={1} count={3} {...props} />
    </LayoutProvider>,
  );
}

describe("TileToolbar", () => {
  it("offers to pin an unpinned tile and pins it on click", () => {
    renderToolbar();
    expect(screen.getByRole("toolbar", { name: "Ada tile actions" })).toBeInTheDocument();
    const pin = screen.getByRole("button", { name: "Pin Ada to the main view" });
    expect(pin).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(pin);
    expect(readLayout()).toMatchObject({ mode: "spotlight", spotlightKey: "attendee:a" });
  });

  it("offers to unpin a pinned tile and unpins it on click", () => {
    renderToolbar({ isSpotlight: true }, [{ type: "PIN", key: "attendee:a" }]);
    expect(readLayout().mode).toBe("spotlight");
    const pin = screen.getByRole("button", { name: "Unpin Ada" });
    expect(pin).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(pin);
    expect(readLayout().mode).toBe("grid");
  });

  it("moves the tile earlier or later", () => {
    renderToolbar();
    fireEvent.click(screen.getByRole("button", { name: "Move Ada earlier" }));
    expect(readLayout().order).toEqual(["attendee:a", "local", "attendee:b"]);
    fireEvent.click(screen.getByRole("button", { name: "Move Ada later" }));
    expect(readLayout().order).toEqual(["local", "attendee:a", "attendee:b"]);
  });

  it("disables moving past either end", () => {
    renderToolbar({ index: 0 });
    expect(screen.getByRole("button", { name: "Move Ada earlier" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Move Ada later" })).toBeEnabled();
  });

  it("disables moving later for the last tile", () => {
    renderToolbar({ index: 2 });
    expect(screen.getByRole("button", { name: "Move Ada later" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Move Ada earlier" })).toBeEnabled();
  });
});
