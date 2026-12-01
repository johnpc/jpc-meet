export function ConnectionBanner({ reconnecting }: { reconnecting: boolean }): JSX.Element | null {
  if (!reconnecting) return null;
  return (
    <div className="toast toast--info" role="status" data-testid="reconnecting-banner">
      <span className="spinner" aria-hidden="true" /> Reconnecting…
    </div>
  );
}
