import { SHARE_NOTICE_TEXT, type ShareNotice as Notice } from "./shareMachine";

export function ShareNotice({ notice, onDismiss }: { notice: Notice; onDismiss: () => void }): JSX.Element | null {
  if (!notice) return null;
  return (
    <div className="toast toast--warning" role="alert" data-testid="share-notice">
      <span>{SHARE_NOTICE_TEXT[notice]}</span>
      <button type="button" className="toast-close" aria-label="Dismiss" onClick={onDismiss}>
        ×
      </button>
    </div>
  );
}
