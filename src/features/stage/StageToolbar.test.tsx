import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { LayoutProvider } from "../layout/LayoutContext";
import { LayoutProbe, LayoutSeed, readLayout } from "../../test/layout";
import { StageToolbar } from "./StageToolbar";

function renderToolbar(tileCount = 2): void {
  render(
    <LayoutProvider>
      <LayoutSeed keys={tileCount ? ["local", "attendee:a"] : []} />
      <LayoutProbe />
      <StageToolbar tileCount={tileCount} />
    </LayoutProvider>,
  );
}

describe("StageToolbar", () => {
  it("shows Grid selected with the tile-size presets", () => {
    renderToolbar();
    expect(screen.getByRole("radio", { name: "Grid" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: "Spotlight" })).toHaveAttribute("aria-checked", "false");
    expect(screen.getByRole("radiogroup", { name: "Tile size" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Fit everyone on screen" })).toHaveAttribute("aria-checked", "true");
  });

  it("switches to spotlight and hides the tile-size presets, then back to grid", () => {
    renderToolbar();
    fireEvent.click(screen.getByRole("radio", { name: "Spotlight" }));
    expect(readLayout().mode).toBe("spotlight");
    expect(screen.getByRole("radio", { name: "Spotlight" })).toHaveAttribute("aria-checked", "true");
    expect(screen.queryByRole("radiogroup", { name: "Tile size" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: "Grid" }));
    expect(readLayout().mode).toBe("grid");
    expect(screen.getByRole("radiogroup", { name: "Tile size" })).toBeInTheDocument();
  });

  it("disables Spotlight when there are no tiles", () => {
    renderToolbar(0);
    expect(screen.getByRole("radio", { name: "Spotlight" })).toBeDisabled();
    expect(screen.getByRole("radio", { name: "Grid" })).toBeEnabled();
  });

  it("changes the tile size preset", () => {
    renderToolbar();
    fireEvent.click(screen.getByRole("radio", { name: "Small tiles" }));
    expect(readLayout().tileSize).toBe("small");
    expect(screen.getByRole("radio", { name: "Small tiles" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: "Fit everyone on screen" })).toHaveAttribute("aria-checked", "false");
    fireEvent.click(screen.getByRole("radio", { name: "Large tiles" }));
    expect(readLayout().tileSize).toBe("large");
  });
});
