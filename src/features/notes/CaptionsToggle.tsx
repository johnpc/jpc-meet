import { useNotes } from "./NotesProvider";

const LABEL: Record<string, string> = {
  off: "Off",
  starting: "Starting…",
  on: "On",
  stopping: "Stopping…",
  error: "Off",
};

/** Switch that turns meeting-wide live captions on or off. */
export function CaptionsToggle(): JSX.Element {
  const { transcript, toggleCaptions, dismissCaptionsError } = useNotes();
  const on = transcript.status === "on" || transcript.status === "stopping";
  const busy =
    transcript.status === "starting" || transcript.status === "stopping";
  return (
    <div className="captions-toggle">
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-busy={busy}
        disabled={busy}
        className={`switch ${on ? "switch--on" : ""}`}
        data-testid="captions-switch"
        onClick={() => void toggleCaptions()}
      >
        <span className="switch-knob" aria-hidden="true" />
        <span className="switch-label">
          Live captions &amp; transcript: {LABEL[transcript.status]}
        </span>
      </button>
      <p className="captions-hint">
        Everyone in the meeting sees captions and the transcript while this is
        on.
      </p>
      {transcript.status === "error" && transcript.error && (
        <p className="captions-error" role="alert">
          {transcript.error}{" "}
          <button
            type="button"
            className="link-button"
            onClick={dismissCaptionsError}
          >
            Dismiss
          </button>
        </p>
      )}
    </div>
  );
}
