import { useLayoutContext } from "../layout/LayoutContext";
import type { LayoutMode, TileSize } from "../layout/layoutMachine";

const MODES: { value: LayoutMode; label: string }[] = [
  { value: "grid", label: "Grid" },
  { value: "spotlight", label: "Spotlight" },
];

const SIZES: { value: TileSize; label: string; title: string }[] = [
  { value: "fit", label: "Fit", title: "Fit everyone on screen" },
  { value: "small", label: "S", title: "Small tiles" },
  { value: "medium", label: "M", title: "Medium tiles" },
  { value: "large", label: "L", title: "Large tiles" },
];

/** Layout mode + tile size controls. Tile size only applies to the grid. */
export function StageToolbar({ tileCount }: { tileCount: number }): JSX.Element {
  const { layout, dispatch } = useLayoutContext();
  return (
    <div className="stage-toolbar" data-testid="stage-toolbar">
      <div className="segmented" role="radiogroup" aria-label="Layout">
        {MODES.map((m) => (
          <button
            key={m.value}
            type="button"
            role="radio"
            aria-checked={layout.mode === m.value}
            className={`segmented-item ${layout.mode === m.value ? "segmented-item--on" : ""}`}
            disabled={m.value === "spotlight" && tileCount === 0}
            onClick={() => dispatch({ type: "SET_MODE", mode: m.value })}
          >
            {m.label}
          </button>
        ))}
      </div>
      {layout.mode === "grid" && (
        <div className="segmented" role="radiogroup" aria-label="Tile size">
          {SIZES.map((s) => (
            <button
              key={s.value}
              type="button"
              role="radio"
              aria-checked={layout.tileSize === s.value}
              aria-label={s.title}
              title={s.title}
              className={`segmented-item ${layout.tileSize === s.value ? "segmented-item--on" : ""}`}
              onClick={() => dispatch({ type: "SET_TILE_SIZE", size: s.value })}
            >
              {s.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
