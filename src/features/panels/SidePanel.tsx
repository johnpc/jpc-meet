import type { ReactNode } from "react";

interface SidePanelProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  testId: string;
}

export function SidePanel({ title, onClose, children, testId }: SidePanelProps): JSX.Element {
  return (
    <aside className="side-panel" aria-label={title} data-testid={testId}>
      <header className="side-panel-header">
        <h2 className="side-panel-title">{title}</h2>
        <button type="button" className="side-panel-close" aria-label={`Close ${title.toLowerCase()}`} onClick={onClose}>
          ×
        </button>
      </header>
      <div className="side-panel-body">{children}</div>
    </aside>
  );
}
