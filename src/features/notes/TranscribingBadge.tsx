import { useNotes } from "./NotesProvider";

/**
 * Tells everyone, including people who didn't turn it on, that the meeting is
 * being transcribed, and lets each person show or hide captions on their screen.
 */
export function TranscribingBadge(): JSX.Element | null {
  const { transcript, captionsVisible, setCaptionsVisible } = useNotes();
  if (transcript.status !== "on" && transcript.status !== "stopping")
    return null;
  return (
    <div
      className="presenter-banner presenter-banner--transcribing"
      role="status"
      data-testid="transcribing-badge"
    >
      <span className="presenter-dot presenter-dot--rec" aria-hidden="true" />
      <span>Live transcription on</span>
      <button
        type="button"
        className="badge-action"
        aria-pressed={captionsVisible}
        data-testid="captions-visibility"
        onClick={() => setCaptionsVisible(!captionsVisible)}
      >
        {captionsVisible ? "Hide captions" : "Show captions"}
      </button>
    </div>
  );
}
