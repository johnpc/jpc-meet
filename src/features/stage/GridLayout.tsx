import { useRef } from "react";
import { aspectFor, fitGrid, presetGrid } from "../layout/gridFit";
import { useLayoutContext } from "../layout/LayoutContext";
import type { StageTile } from "./stageTiles";
import { Tile } from "./Tile";
import { useDragReorder } from "./useDragReorder";
import { useStageSize } from "./useStageSize";

export const GRID_GAP = 8;

export function GridLayout({ tiles }: { tiles: StageTile[] }): JSX.Element {
  const ref = useRef<HTMLDivElement>(null);
  const { width, height } = useStageSize(ref);
  const { layout } = useLayoutContext();
  const { dragging, over, handlersFor } = useDragReorder();

  const fit =
    layout.tileSize === "fit"
      ? fitGrid(tiles.length, width, height, GRID_GAP, aspectFor(width, height))
      : presetGrid(layout.tileSize, width, GRID_GAP);
  const measured = width > 0 && fit.tileWidth > 0;

  return (
    <div
      ref={ref}
      className={`stage-grid ${layout.tileSize === "fit" ? "stage-grid--fit" : "stage-grid--scroll"}`}
      data-testid="stage-grid"
      data-columns={fit.columns}
      style={measured ? { gridTemplateColumns: `repeat(${fit.columns}, ${fit.tileWidth}px)` } : undefined}
    >
      {tiles.map((tile, index) => (
        <Tile
          key={tile.key}
          tile={tile}
          index={index}
          count={tiles.length}
          isSpotlight={false}
          variant="grid"
          style={measured ? { height: fit.tileHeight, aspectRatio: "auto" } : undefined}
          drag={handlersFor(tile.key)}
          dragState={dragging === tile.key ? "dragging" : over === tile.key ? "over" : null}
        />
      ))}
    </div>
  );
}
