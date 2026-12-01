import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useMeetingSession } from "@meeting-sdk";
import { useNotes } from "./NotesProvider";
import { notesFilename, visibleNotes } from "./notesMachine";

export function downloadText(filename: string, text: string): void {
  const blob = new Blob([text], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** Generate / regenerate button plus the rendered notes with copy & download. */
export function NotesView(): JSX.Element {
  const { notes, transcript, generateNotes } = useNotes();
  const { meetingId } = useMeetingSession();
  const [copied, setCopied] = useState(false);
  const finalLines = transcript.lines.filter((l) => !l.isPartial).length;
  const text = visibleNotes(notes);
  const generating = notes.phase === "generating";

  const copy = async (): Promise<void> => {
    if (!text) return;
    await navigator.clipboard?.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <section
      className="notes-view"
      aria-label="AI notes"
      data-testid="notes-view"
    >
      <div className="notes-actions">
        <button
          type="button"
          className="notes-generate"
          data-testid="generate-notes"
          disabled={generating || finalLines === 0}
          onClick={() => void generateNotes()}
        >
          {generating
            ? "Summarizing…"
            : text
              ? "Regenerate notes"
              : "Generate notes"}
        </button>
        {text && (
          <>
            <button
              type="button"
              className="notes-secondary"
              onClick={() => void copy()}
            >
              {copied ? "Copied" : "Copy"}
            </button>
            <button
              type="button"
              className="notes-secondary"
              onClick={() =>
                downloadText(notesFilename(meetingId ?? "meeting"), text)
              }
            >
              Download .md
            </button>
          </>
        )}
      </div>
      {finalLines === 0 && !text && (
        <p className="notes-hint">
          Notes are written from the transcript, so turn on live captions first.
        </p>
      )}
      {notes.phase === "error" && (
        <p className="captions-error" role="alert">
          {notes.message}
        </p>
      )}
      {notes.phase === "ready" && notes.fromEarlier && (
        <p className="notes-hint">
          Notes from earlier in this meeting. Regenerate to include what was
          said since.
        </p>
      )}
      {text && (
        <article
          className={`notes-markdown ${generating ? "notes-markdown--stale" : ""}`}
          data-testid="notes-markdown"
        >
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown>
        </article>
      )}
    </section>
  );
}
