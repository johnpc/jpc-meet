import { useCallback, useRef } from "react";
import { useOverflowCount } from "./useOverflowCount";
import { useLayoutContext } from "../layout/LayoutContext";
import { Splitter } from "./Splitter";
import type { StageTile } from "./stageTiles";
import { Tile } from "./Tile";
import { useDragReorder } from "./useDragReorder";
import { useStageSize } from "./useStageSize";

/** Below this width the filmstrip moves under the stage. */
export const NARROW_STAGE_PX = 720;

export function SpotlightLayout({
  tiles,
  spotlightKey,
}: {
  tiles: StageTile[];
  spotlightKey: string;
}): JSX.Element {
  const ref = useRef<HTMLDivElement>(null);
  const { width, height } = useStageSize(ref);
  const { layout, dispatch } = useLayoutContext();
  const { dragging, over, handlersFor } = useDragReorder();
  const stripRef = useRef<HTMLDivElement>(null);

  // Before the first measurement, guess from the viewport so the splitter's
  // orientation is right on the very first frame (tests and users both read it).
  const narrow = (width > 0 ? width : window.innerWidth) < NARROW_STAGE_PX;
  const main = tiles.find((t) => t.key === spotlightKey) ?? tiles[0];
  const strip = tiles.filter((t) => t.key !== main.key);
  const extent = narrow ? height : width;
  const ratioPct = `${Math.round(layout.filmstripRatio * 1000) / 10}%`;

  const hidden = useOverflowCount(stripRef, narrow, [
    strip.length,
    layout.filmstripRatio,
    width,
    height,
  ]);
  const revealHidden = useCallback(() => {
    const el = stripRef.current;
    if (!el) return;
    if (narrow) el.scrollBy({ left: el.clientWidth * 0.8, behavior: "smooth" });
    else el.scrollBy({ top: el.clientHeight * 0.8, behavior: "smooth" });
  }, [narrow]);

  const onResize = useCallback(
    (ratio: number) => dispatch({ type: "SET_FILMSTRIP_RATIO", ratio }),
    [dispatch],
  );

  return (
    <div
      ref={ref}
      className={`stage-spotlight ${narrow ? "stage-spotlight--stacked" : ""}`}
      data-testid="stage-spotlight"
      style={{ ["--filmstrip" as string]: strip.length ? ratioPct : "0%" }}
    >
      <div className="stage-main">
        <Tile
          tile={main}
          index={tiles.indexOf(main)}
          count={tiles.length}
          isSpotlight
          isPinned={layout.spotlightSource === "user"}
          variant="stage"
        />
      </div>
      {strip.length > 0 && (
        <>
          <Splitter
            orientation={narrow ? "horizontal" : "vertical"}
            ratio={layout.filmstripRatio}
            extent={extent}
            onChange={onResize}
          />
          <div className="stage-filmstrip-wrap">
            <div
              ref={stripRef}
              className="stage-filmstrip"
              data-testid="stage-filmstrip"
              role="list"
              aria-label="Other participants"
            >
              {strip.map((tile) => {
                const index = tiles.indexOf(tile);
                return (
                  <Tile
                    key={tile.key}
                    tile={tile}
                    index={index}
                    count={tiles.length}
                    isSpotlight={false}
                    variant="strip"
                    drag={handlersFor(tile.key)}
                    dragState={
                      dragging === tile.key
                        ? "dragging"
                        : over === tile.key
                          ? "over"
                          : null
                    }
                  />
                );
              })}
            </div>
            {hidden > 0 && (
              <button
                type="button"
                className="filmstrip-more"
                data-testid="filmstrip-more"
                aria-label={`${hidden} more participants, scroll to see them`}
                onClick={revealHidden}
              >
                +{hidden}
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
