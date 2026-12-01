import { describe, expect, it } from "vitest";
import { PORTRAIT_TILE_ASPECT, PRESET_WIDTHS, TILE_ASPECT, aspectFor, fitGrid, presetGrid } from "./gridFit";

describe("aspectFor", () => {
  it("uses widescreen tiles on landscape or square stages and taller tiles on portrait stages", () => {
    expect(aspectFor(1600, 900)).toBe(TILE_ASPECT);
    expect(aspectFor(800, 800)).toBe(TILE_ASPECT);
    expect(aspectFor(400, 900)).toBe(PORTRAIT_TILE_ASPECT);
  });
});

describe("fitGrid", () => {
  it("returns an empty single-column grid when there is nothing to lay out or no room", () => {
    const empty = { columns: 1, tileWidth: 0, tileHeight: 0 };
    expect(fitGrid(0, 1000, 800, 8)).toEqual(empty);
    expect(fitGrid(3, 0, 800, 8)).toEqual(empty);
    expect(fitGrid(3, 1000, 0, 8)).toEqual(empty);
  });

  it("gives a single tile the whole stage at 16:9", () => {
    expect(fitGrid(1, 1600, 900, 0)).toEqual({ columns: 1, tileWidth: 1600, tileHeight: 900 });
  });

  it("limits a single tile by height on a tall narrow stage", () => {
    const fit = fitGrid(1, 1000, 100, 0);
    expect(fit.columns).toBe(1);
    expect(fit.tileWidth).toBe(Math.floor(100 * TILE_ASPECT));
  });

  it("picks the column count that maximises tile size", () => {
    expect(fitGrid(4, 1000, 1000, 0).columns).toBe(2);
    expect(fitGrid(2, 2000, 500, 0).columns).toBe(2);
    expect(fitGrid(3, 400, 2000, 0).columns).toBe(1);
  });

  it("honours a custom tile aspect ratio", () => {
    const portrait = fitGrid(3, 400, 900, 8, PORTRAIT_TILE_ASPECT);
    expect(portrait).toEqual({ columns: 1, tileWidth: 221, tileHeight: 294 });
    expect(fitGrid(3, 400, 900, 8).tileWidth).toBe(400);
  });

  it("accounts for the gap between tiles", () => {
    const noGap = fitGrid(2, 1000, 400, 0);
    const gap = fitGrid(2, 1000, 400, 20);
    expect(gap.columns).toBe(2);
    expect(gap.tileWidth).toBe(noGap.tileWidth - 10);
    expect(gap.tileHeight).toBe(Math.floor(gap.tileWidth / TILE_ASPECT));
  });
});

describe("presetGrid", () => {
  it("packs as many preset-width columns as fit", () => {
    expect(presetGrid("small", 1000, 8)).toEqual({ columns: 4, tileWidth: 200, tileHeight: Math.floor(200 / TILE_ASPECT) });
    expect(presetGrid("medium", 1000, 8).columns).toBe(3);
    expect(presetGrid("large", 1000, 8).columns).toBe(2);
  });

  it("shrinks the tile to the stage on a stage narrower than one preset", () => {
    const fit = presetGrid("large", 300, 8);
    expect(fit.columns).toBe(1);
    expect(fit.tileWidth).toBe(300);
    expect(fit.tileWidth).toBeLessThan(PRESET_WIDTHS.large);
  });
});
