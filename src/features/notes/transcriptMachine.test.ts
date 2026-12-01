import { describe, expect, it } from "vitest";
import type { TranscriptSegment } from "../../sdk/contract";
import {
  CAPTION_MAX_CHARS,
  MAX_LINES,
  captionLines,
  tailOf,
  initialTranscriptState,
  transcriptReducer,
  transcriptToText,
  type TranscriptLine,
  type TranscriptState,
} from "./transcriptMachine";

function segment(
  overrides: Partial<TranscriptSegment> = {},
): TranscriptSegment {
  return {
    resultId: "r1",
    attendeeId: "attendee-1",
    text: "hello there",
    isPartial: false,
    startMs: 0,
    endMs: 1000,
    ...overrides,
  };
}

function line(overrides: Partial<TranscriptLine> = {}): TranscriptLine {
  return {
    id: "r1",
    attendeeId: "attendee-1",
    text: "hello",
    isPartial: false,
    startMs: 0,
    ...overrides,
  };
}

const at = (
  status: TranscriptState["status"],
  error: string | null = null,
): TranscriptState => ({
  ...initialTranscriptState,
  status,
  error,
});

describe("transcriptReducer — status", () => {
  it("starts off with no lines and no error", () => {
    expect(initialTranscriptState).toEqual({
      status: "off",
      error: null,
      lines: [],
    });
  });

  it("START moves off or error to starting and clears the error", () => {
    expect(
      transcriptReducer(initialTranscriptState, { type: "START" }),
    ).toEqual(at("starting"));
    expect(transcriptReducer(at("error", "boom"), { type: "START" })).toEqual(
      at("starting"),
    );
  });

  it("START is ignored while starting, on or stopping", () => {
    for (const status of ["starting", "on", "stopping"] as const) {
      const state = at(status);
      expect(transcriptReducer(state, { type: "START" })).toBe(state);
    }
  });

  it("STOP only applies while on", () => {
    expect(transcriptReducer(at("on"), { type: "STOP" })).toEqual(
      at("stopping"),
    );
    for (const status of ["off", "starting", "stopping", "error"] as const) {
      const state = at(status);
      expect(transcriptReducer(state, { type: "STOP" })).toBe(state);
    }
  });

  it("STATUS on turns the transcript on from any state and clears a stale error", () => {
    expect(
      transcriptReducer(at("starting"), { type: "STATUS", on: true }),
    ).toEqual(at("on"));
    expect(
      transcriptReducer(at("error", "x"), {
        type: "STATUS",
        on: true,
        message: "ok",
      }),
    ).toEqual(at("on"));
  });

  it("STATUS off turns it off unless an error is being shown", () => {
    expect(
      transcriptReducer(at("stopping"), { type: "STATUS", on: false }),
    ).toEqual(at("off"));
    expect(transcriptReducer(at("on"), { type: "STATUS", on: false })).toEqual(
      at("off"),
    );
    const error = at("error", "boom");
    expect(transcriptReducer(error, { type: "STATUS", on: false })).toBe(error);
  });

  it("FAILED records the message and keeps the lines", () => {
    const withLines: TranscriptState = { ...at("on"), lines: [line()] };
    expect(
      transcriptReducer(withLines, { type: "FAILED", message: "nope" }),
    ).toEqual({
      status: "error",
      error: "nope",
      lines: [line()],
    });
  });

  it("DISMISS_ERROR returns to off only from error", () => {
    expect(
      transcriptReducer(at("error", "x"), { type: "DISMISS_ERROR" }),
    ).toEqual(at("off"));
    const on = at("on");
    expect(transcriptReducer(on, { type: "DISMISS_ERROR" })).toBe(on);
  });

  it("CLEAR drops the lines and keeps the status", () => {
    const withLines: TranscriptState = { ...at("on"), lines: [line()] };
    expect(transcriptReducer(withLines, { type: "CLEAR" })).toEqual(at("on"));
  });
});

describe("transcriptReducer — segments", () => {
  it("appends a new segment, trimming its text", () => {
    const next = transcriptReducer(initialTranscriptState, {
      type: "SEGMENT",
      segment: segment({ text: "  hi  ", isPartial: true, startMs: 5 }),
    });
    expect(next.lines).toEqual([
      {
        id: "r1",
        attendeeId: "attendee-1",
        text: "hi",
        isPartial: true,
        startMs: 5,
      },
    ]);
  });

  it("replaces a partial in place when a later result shares its id", () => {
    const partial = transcriptReducer(initialTranscriptState, {
      type: "SEGMENT",
      segment: segment({ text: "hello", isPartial: true }),
    });
    const other = transcriptReducer(partial, {
      type: "SEGMENT",
      segment: segment({ resultId: "r2", text: "yo" }),
    });
    const final = transcriptReducer(other, {
      type: "SEGMENT",
      segment: segment({ text: "hello there" }),
    });
    expect(final.lines.map((l) => [l.id, l.text, l.isPartial])).toEqual([
      ["r1", "hello there", false],
      ["r2", "yo", false],
    ]);
  });

  it("drops a line when its final text is blank and ignores blank new segments", () => {
    const partial = transcriptReducer(initialTranscriptState, {
      type: "SEGMENT",
      segment: segment({ text: "um", isPartial: true }),
    });
    expect(
      transcriptReducer(partial, {
        type: "SEGMENT",
        segment: segment({ text: "   " }),
      }).lines,
    ).toEqual([]);
    expect(
      transcriptReducer(initialTranscriptState, {
        type: "SEGMENT",
        segment: segment({ text: "" }),
      }).lines,
    ).toEqual([]);
  });

  it("keeps only the newest MAX_LINES lines", () => {
    let state = initialTranscriptState;
    for (let i = 0; i < MAX_LINES + 2; i++) {
      state = transcriptReducer(state, {
        type: "SEGMENT",
        segment: segment({ resultId: `r${i}`, text: `t${i}` }),
      });
    }
    expect(state.lines).toHaveLength(MAX_LINES);
    expect(state.lines[0].id).toBe("r2");
    expect(state.lines[MAX_LINES - 1].id).toBe(`r${MAX_LINES + 1}`);
  });
});

describe("transcriptToText", () => {
  it("renders final, non-empty lines as 'Speaker: text' and skips partials", () => {
    const lines = [
      line({ id: "a", attendeeId: "attendee-1", text: "first" }),
      line({ id: "b", attendeeId: null, text: "still talk", isPartial: true }),
      line({ id: "c", attendeeId: "attendee-local", text: "second" }),
      line({ id: "d", attendeeId: null, text: "" }),
    ];
    const nameOf = (id: string | null): string =>
      id === "attendee-local" ? "You" : (id ?? "Someone");
    expect(transcriptToText(lines, nameOf)).toBe(
      "attendee-1: first\nYou: second",
    );
  });

  it("is empty for an empty transcript", () => {
    expect(transcriptToText([], () => "x")).toBe("");
  });
});

describe("captionLines", () => {
  const lines = [line({ id: "a" }), line({ id: "b" }), line({ id: "c" })];

  it("returns the last two lines by default", () => {
    expect(captionLines(lines).map((l) => l.id)).toEqual(["b", "c"]);
  });

  it("honours a custom count and short lists", () => {
    expect(captionLines(lines, 1).map((l) => l.id)).toEqual(["c"]);
    expect(captionLines([line({ id: "only" })]).map((l) => l.id)).toEqual([
      "only",
    ]);
    expect(captionLines([])).toEqual([]);
  });
});

describe("tailOf / caption clipping", () => {
  it("leaves short lines alone", () => {
    expect(tailOf("hello there")).toBe("hello there");
  });

  it("keeps the tail of long lines, starting at a word boundary, with an ellipsis", () => {
    const words = Array.from({ length: 60 }, (_, i) => `word${i}`).join(" ");
    const clipped = tailOf(words);
    expect(clipped.startsWith("…")).toBe(true);
    expect(clipped.length).toBeLessThanOrEqual(CAPTION_MAX_CHARS + 1);
    expect(clipped.endsWith("word59")).toBe(true);
    expect(clipped.slice(1).startsWith("word")).toBe(true);
  });

  it("falls back to a hard cut when there is no early word boundary", () => {
    const long = "x".repeat(400);
    expect(tailOf(long)).toBe(`…${"x".repeat(CAPTION_MAX_CHARS)}`);
  });

  it("captionLines clips each line", () => {
    const long = "y ".repeat(200).trim();
    const [line] = captionLines([
      { id: "1", attendeeId: null, text: long, isPartial: false, startMs: 0 },
    ]);
    expect(line.text.length).toBeLessThanOrEqual(CAPTION_MAX_CHARS + 1);
  });
});
