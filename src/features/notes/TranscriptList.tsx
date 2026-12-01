import { useEffect, useRef } from "react";
import { useNotes } from "./NotesProvider";

export function TranscriptList(): JSX.Element {
  const { transcript, nameOf } = useNotes();
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [transcript.lines]);

  if (transcript.lines.length === 0) {
    return (
      <p className="transcript-empty" data-testid="transcript-empty">
        {transcript.status === "on"
          ? "Listening… the transcript appears here as people talk."
          : "Turn on live captions to build a transcript."}
      </p>
    );
  }

  return (
    <ol
      className="transcript-list"
      aria-label="Transcript"
      data-testid="transcript-list"
    >
      {transcript.lines.map((line) => (
        <li
          key={line.id}
          className={`transcript-line ${line.isPartial ? "transcript-line--partial" : ""}`}
        >
          <span className="transcript-speaker">{nameOf(line.attendeeId)}</span>
          <span className="transcript-text">{line.text}</span>
        </li>
      ))}
      <div ref={endRef} />
    </ol>
  );
}
