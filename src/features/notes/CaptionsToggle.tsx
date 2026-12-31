import { useNotes } from "./NotesProvider";

const LABEL: Record<string, string> = {
  off: "Off",
  starting: "Starting…",
  on: "On",
  stopping: "Stopping…",
  error: "Off",
};

/** Switch that turns meeting-wide live transcription on or off, plus this screen's captions preference. */
export function CaptionsToggle(): JSX.Element {
  const { transcript, toggleCaptions, dismissCaptionsError, captionsVisible, setCaptionsVisible } = useNotes();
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
          Live transcription: {LABEL[transcript.status]}
        </span>
      </button>
      <p className="captions-hint">
        Everyone in the meeting gets the transcript while this is on. Captions
        stay hidden on each screen until that person shows them.
      </p>
      <button
        type="button"
        role="switch"
        aria-checked={captionsVisible}
        className={`switch ${captionsVisible ? "switch--on" : ""}`}
        data-testid="captions-visible-switch"
        onClick={() => setCaptionsVisible(!captionsVisible)}
      >
        <span className="switch-knob" aria-hidden="true" />
        <span className="switch-label">
          Show captions on my screen: {captionsVisible ? "On" : "Off"}
        </span>
      </button>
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
