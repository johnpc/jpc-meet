import { useState, type MouseEvent, type ReactNode } from "react";
import { EditNameModal } from "../../components/EditNameModal";
import { useRename } from "./RenameContext";

interface RenameTriggerProps {
  className?: string;
  children: ReactNode;
  /** Accessible name; the visible children are usually the current name. */
  label?: string;
}

/**
 * Wraps whatever shows your name so a single click opens the rename dialog.
 * Stops propagation so tiles don't also pin/drag when you click the name.
 */
export function RenameTrigger({ className, children, label = "Change your name" }: RenameTriggerProps): JSX.Element {
  const { name, rename } = useRename();
  const [open, setOpen] = useState(false);

  const onClick = (e: MouseEvent<HTMLButtonElement>): void => {
    e.stopPropagation();
    setOpen(true);
  };

  return (
    <>
      <button
        type="button"
        className={className}
        aria-label={label}
        title={label}
        data-testid="rename-trigger"
        onClick={onClick}
        onDoubleClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
        draggable={false}
      >
        {children}
        <span className="rename-pencil" aria-hidden="true">
          ✎
        </span>
      </button>
      <EditNameModal
        currentName={name}
        isOpen={open}
        onSave={(newName) => {
          rename(newName);
          setOpen(false);
        }}
        onCancel={() => setOpen(false)}
      />
    </>
  );
}
