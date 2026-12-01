import { Arrow, Pin } from "amazon-chime-sdk-component-library-react";
import { useLayoutContext } from "../layout/LayoutContext";

interface TileToolbarProps {
  tileKey: string;
  name: string;
  isSpotlight: boolean;
  isPinned?: boolean;
  index: number;
  count: number;
}

/** Per-tile actions. Visible on hover/focus; always reachable by keyboard. */
export function TileToolbar({
  tileKey,
  name,
  isSpotlight,
  isPinned = isSpotlight,
  index,
  count,
}: TileToolbarProps): JSX.Element {
  const { dispatch } = useLayoutContext();
  const pinLabel = isSpotlight
    ? `Unpin ${name}`
    : `Pin ${name} to the main view`;
  return (
    <div
      className="tile-toolbar"
      role="toolbar"
      aria-label={`${name} tile actions`}
    >
      <button
        type="button"
        className={`tile-action ${isPinned ? "tile-action--active" : ""}`}
        aria-label={pinLabel}
        aria-pressed={isPinned}
        title={pinLabel}
        onClick={() =>
          dispatch(
            isSpotlight ? { type: "UNPIN" } : { type: "PIN", key: tileKey },
          )
        }
      >
        <Pin />
      </button>
      <button
        type="button"
        className="tile-action"
        aria-label={`Move ${name} earlier`}
        title="Move earlier"
        disabled={index === 0}
        onClick={() => dispatch({ type: "MOVE", key: tileKey, direction: -1 })}
      >
        <Arrow direction="left" />
      </button>
      <button
        type="button"
        className="tile-action"
        aria-label={`Move ${name} later`}
        title="Move later"
        disabled={index >= count - 1}
        onClick={() => dispatch({ type: "MOVE", key: tileKey, direction: 1 })}
      >
        <Arrow direction="right" />
      </button>
    </div>
  );
}
