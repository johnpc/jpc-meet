import { useCallback, useState, type DragEvent } from "react";
import { useLayoutContext } from "../layout/LayoutContext";

const MIME = "application/x-jpc-meet-tile";

export interface DragHandlers {
  draggable: true;
  onDragStart: (e: DragEvent<HTMLElement>) => void;
  onDragOver: (e: DragEvent<HTMLElement>) => void;
  onDragLeave: () => void;
  onDrop: (e: DragEvent<HTMLElement>) => void;
  onDragEnd: () => void;
}

/** HTML5 drag-and-drop reordering; keyboard/buttons remain the a11y path. */
export function useDragReorder(): {
  dragging: string | null;
  over: string | null;
  handlersFor: (key: string) => DragHandlers;
} {
  const { dispatch } = useLayoutContext();
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);

  const handlersFor = useCallback(
    (key: string): DragHandlers => ({
      draggable: true,
      onDragStart: (e) => {
        e.dataTransfer.setData(MIME, key);
        e.dataTransfer.effectAllowed = "move";
        setDragging(key);
      },
      onDragOver: (e) => {
        if (!dragging || dragging === key) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        setOver(key);
      },
      onDragLeave: () => setOver((o) => (o === key ? null : o)),
      onDrop: (e) => {
        e.preventDefault();
        const from = e.dataTransfer.getData(MIME) || dragging;
        if (from && from !== key) dispatch({ type: "REORDER", from, to: key });
        setDragging(null);
        setOver(null);
      },
      onDragEnd: () => {
        setDragging(null);
        setOver(null);
      },
    }),
    [dispatch, dragging],
  );

  return { dragging, over, handlersFor };
}
