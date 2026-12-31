import type { CSSProperties, KeyboardEvent } from "react";
import { Pin } from "amazon-chime-sdk-component-library-react";
import { useLayoutContext } from "../layout/LayoutContext";
import type { StageTile } from "./stageTiles";
import { TileMedia } from "./TileMedia";
import { TileToolbar } from "./TileToolbar";
import { RenameTrigger } from "../rename/RenameTrigger";
import { useSpeakingContext } from "../speaking/SpeakingContext";
import type { DragHandlers } from "./useDragReorder";

interface TileProps {
  tile: StageTile;
  index: number;
  count: number;
  isSpotlight: boolean;
  /** True only for an explicit user pin (not an automatic share spotlight). */
  isPinned?: boolean;
  variant: "grid" | "stage" | "strip";
  style?: CSSProperties;
  drag?: DragHandlers;
  dragState?: "dragging" | "over" | null;
}

export function Tile({
  tile,
  index,
  count,
  isSpotlight,
  isPinned = isSpotlight,
  variant,
  style,
  drag,
  dragState,
}: TileProps): JSX.Element {
  const { dispatch } = useLayoutContext();
  const speaking = useSpeakingContext();
  const isSpeaking = tile.kind !== "content" && speaking.isSpeaking(tile.attendeeId);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>): void => {
    if (e.target !== e.currentTarget) return;
    if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      e.preventDefault();
      dispatch({ type: "MOVE", key: tile.key, direction: -1 });
    } else if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      e.preventDefault();
      dispatch({ type: "MOVE", key: tile.key, direction: 1 });
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      dispatch(
        isSpotlight ? { type: "UNPIN" } : { type: "PIN", key: tile.key },
      );
    }
  };

  const classes = [
    "tile",
    `tile--${variant}`,
    `tile--${tile.kind}`,
    isSpotlight ? "tile--spotlight" : "",
    isSpeaking ? "tile--speaking" : "",
    tile.paused ? "tile--paused" : "",
    dragState ? `tile--${dragState}` : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      className={classes}
      style={style}
      role="group"
      aria-label={`${tile.name}${isSpotlight ? ", pinned" : ""}`}
      aria-roledescription="video tile"
      tabIndex={0}
      data-testid="stage-tile"
      data-tile-key={tile.key}
      data-tile-kind={tile.kind}
      data-speaking={isSpeaking ? "true" : undefined}
      onKeyDown={onKeyDown}
      onDoubleClick={() =>
        dispatch(
          isSpotlight ? { type: "UNPIN" } : { type: "PIN", key: tile.key },
        )
      }
      {...drag}
    >
      <TileMedia tile={tile} />
      {tile.paused && (
        <div className="tile-paused-overlay" data-testid="tile-paused">
          <span>Paused</span>
        </div>
      )}
      <div
        className={`tile-nameplate ${tile.kind === "local" ? "tile-nameplate--interactive" : ""}`}
      >
        {tile.kind === "local" ? (
          <RenameTrigger className="tile-rename">
            <span className="tile-name">{tile.name}</span>
            <span className="tile-you">
              <span className="tile-you-paren">(</span>You
              <span className="tile-you-paren">)</span>
            </span>
          </RenameTrigger>
        ) : (
          <span className="tile-name">{tile.name}</span>
        )}
        {tile.kind !== "content" && tile.isSharing && (
          <span className="tile-badge">Presenting</span>
        )}
        {isPinned && (
          <span
            className="tile-pinned"
            data-testid="tile-pinned"
            title="Pinned"
          >
            <Pin />
            Pinned
          </span>
        )}
      </div>
      {count > 1 && (
        <TileToolbar
          tileKey={tile.key}
          name={tile.name}
          isSpotlight={isSpotlight}
          isPinned={isPinned}
          index={index}
          count={count}
        />
      )}
    </div>
  );
}
