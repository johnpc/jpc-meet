import { useCallback, useRef, type KeyboardEvent, type PointerEvent } from "react";
import { MAX_FILMSTRIP_RATIO, MIN_FILMSTRIP_RATIO } from "../layout/layoutMachine";

interface SplitterProps {
  orientation: "vertical" | "horizontal";
  ratio: number;
  /** Total stage extent along the drag axis, in px. */
  extent: number;
  onChange: (ratio: number) => void;
}

const KEY_STEP = 0.02;

/** Drag (pointer) or arrow-key resizable divider between stage and filmstrip. */
export function Splitter({ orientation, ratio, extent, onChange }: SplitterProps): JSX.Element {
  const start = useRef<{ pos: number; ratio: number } | null>(null);

  const onPointerDown = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      start.current = { pos: orientation === "vertical" ? e.clientX : e.clientY, ratio };
    },
    [orientation, ratio],
  );

  const onPointerMove = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (!start.current || extent <= 0) return;
      const pos = orientation === "vertical" ? e.clientX : e.clientY;
      // The filmstrip sits after the splitter, so dragging toward it shrinks it.
      onChange(start.current.ratio - (pos - start.current.pos) / extent);
    },
    [extent, onChange, orientation],
  );

  const onPointerUp = useCallback(() => {
    start.current = null;
  }, []);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>): void => {
    const grow = orientation === "vertical" ? "ArrowLeft" : "ArrowUp";
    const shrink = orientation === "vertical" ? "ArrowRight" : "ArrowDown";
    if (e.key === grow) onChange(ratio + KEY_STEP);
    else if (e.key === shrink) onChange(ratio - KEY_STEP);
    else return;
    e.preventDefault();
  };

  return (
    <div
      className={`splitter splitter--${orientation}`}
      role="separator"
      aria-label="Resize filmstrip"
      aria-orientation={orientation}
      aria-valuemin={Math.round(MIN_FILMSTRIP_RATIO * 100)}
      aria-valuemax={Math.round(MAX_FILMSTRIP_RATIO * 100)}
      aria-valuenow={Math.round(ratio * 100)}
      tabIndex={0}
      data-testid="splitter"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onKeyDown={onKeyDown}
    >
      <span className="splitter-grip" aria-hidden="true" />
    </div>
  );
}
