import { captionLines } from "./transcriptMachine";
import { useNotes } from "./NotesProvider";

/**
 * The last couple of transcript lines, overlaid at the bottom of the stage.
 * Only while the meeting is transcribed AND this screen has opted in to captions.
 */
export function CaptionsBar(): JSX.Element | null {
  const { transcript, nameOf, captionsVisible } = useNotes();
  if (!captionsVisible) return null;
  if (transcript.status !== "on" && transcript.status !== "stopping")
    return null;
  const lines = captionLines(transcript.lines);
  return (
    <div
      className="captions-bar"
      role="log"
      aria-live="polite"
      aria-label="Live captions"
      data-testid="captions-bar"
    >
      {lines.length === 0 ? (
        <span className="caption-line caption-line--hint">Listening…</span>
      ) : (
        lines.map((line) => (
          <span
            key={line.id}
            className={`caption-line ${line.isPartial ? "caption-line--partial" : ""}`}
          >
            <strong>{nameOf(line.attendeeId)}:</strong> {line.text}
          </span>
        ))
      )}
    </div>
  );
}
