import type { TileSize } from "./layoutMachine";

export interface GridFit {
  columns: number;
  tileWidth: number;
  tileHeight: number;
}

export const TILE_ASPECT = 16 / 9;
/** Portrait stages (phones) get taller tiles so faces, not letterbox, fill the screen. */
export const PORTRAIT_TILE_ASPECT = 3 / 4;

export function aspectFor(width: number, height: number): number {
  return height > width ? PORTRAIT_TILE_ASPECT : TILE_ASPECT;
}

/** Fixed tile widths for the manual size presets, in CSS px. */
export const PRESET_WIDTHS: Record<Exclude<TileSize, "fit">, number> = {
  small: 200,
  medium: 320,
  large: 480,
};

/**
 * Best-fit grid: the column count that maximises tile area while every tile
 * stays fully visible (no scrolling). Pure, so it is trivially testable.
 */
export function fitGrid(count: number, width: number, height: number, gap: number, aspect = TILE_ASPECT): GridFit {
  if (count <= 0 || width <= 0 || height <= 0) {
    return { columns: 1, tileWidth: 0, tileHeight: 0 };
  }
  let best: GridFit = { columns: 1, tileWidth: 0, tileHeight: 0 };
  for (let columns = 1; columns <= count; columns++) {
    const rows = Math.ceil(count / columns);
    const maxW = (width - gap * (columns - 1)) / columns;
    const maxH = (height - gap * (rows - 1)) / rows;
    const tileWidth = Math.floor(Math.min(maxW, maxH * aspect));
    if (tileWidth > best.tileWidth) {
      best = { columns, tileWidth, tileHeight: Math.floor(tileWidth / aspect) };
    }
  }
  return best;
}

export function presetGrid(size: Exclude<TileSize, "fit">, width: number, gap: number): GridFit {
  const target = PRESET_WIDTHS[size];
  const columns = Math.max(1, Math.floor((width + gap) / (target + gap)));
  const tileWidth = Math.floor(Math.min(target, (width - gap * (columns - 1)) / columns));
  return { columns, tileWidth, tileHeight: Math.floor(tileWidth / TILE_ASPECT) };
}
