import { describe, expect, it } from "vitest";
import {
  initialNotesState,
  notesFilename,
  notesReducer,
  visibleNotes,
  type NotesState,
} from "./notesMachine";

const ready = (notes: string, fromEarlier = false): NotesState => ({
  phase: "ready",
  notes,
  fromEarlier,
});

describe("notesReducer", () => {
  it("starts idle", () => {
    expect(initialNotesState).toEqual({ phase: "idle" });
  });

  it("LOAD only leaves idle", () => {
    expect(notesReducer(initialNotesState, { type: "LOAD" })).toEqual({
      phase: "loading",
    });
    const generating: NotesState = { phase: "generating", previous: null };
    expect(notesReducer(generating, { type: "LOAD" })).toBe(generating);
  });

  it("LOADED with saved notes is ready-from-earlier; without them returns to idle", () => {
    const loading: NotesState = { phase: "loading" };
    expect(
      notesReducer(loading, { type: "LOADED", notes: "## earlier" }),
    ).toEqual(ready("## earlier", true));
    expect(notesReducer(loading, { type: "LOADED", notes: null })).toEqual({
      phase: "idle",
    });
    expect(notesReducer(loading, { type: "LOADED", notes: "" })).toEqual({
      phase: "idle",
    });
  });

  it("LOADED is ignored outside loading", () => {
    expect(
      notesReducer(initialNotesState, { type: "LOADED", notes: "x" }),
    ).toBe(initialNotesState);
  });

  it("GENERATE from idle has nothing to fall back to", () => {
    expect(notesReducer(initialNotesState, { type: "GENERATE" })).toEqual({
      phase: "generating",
      previous: null,
    });
  });

  it("GENERATE from ready or error keeps the last good copy", () => {
    expect(notesReducer(ready("old"), { type: "GENERATE" })).toEqual({
      phase: "generating",
      previous: "old",
    });
    const error: NotesState = {
      phase: "error",
      message: "m",
      previous: "older",
    };
    expect(notesReducer(error, { type: "GENERATE" })).toEqual({
      phase: "generating",
      previous: "older",
    });
  });

  it("GENERATE is ignored while generating or loading", () => {
    const generating: NotesState = { phase: "generating", previous: "p" };
    expect(notesReducer(generating, { type: "GENERATE" })).toBe(generating);
    const loading: NotesState = { phase: "loading" };
    expect(notesReducer(loading, { type: "GENERATE" })).toBe(loading);
  });

  it("READY and FAILED only resolve a generation in flight", () => {
    const generating: NotesState = { phase: "generating", previous: "old" };
    expect(notesReducer(generating, { type: "READY", notes: "new" })).toEqual(
      ready("new"),
    );
    expect(
      notesReducer(generating, { type: "FAILED", message: "boom" }),
    ).toEqual({
      phase: "error",
      message: "boom",
      previous: "old",
    });
    const idle = initialNotesState;
    expect(notesReducer(idle, { type: "READY", notes: "x" })).toBe(idle);
    expect(notesReducer(idle, { type: "FAILED", message: "x" })).toBe(idle);
  });
});

describe("visibleNotes", () => {
  it("shows ready notes, and the previous copy while generating or after an error", () => {
    expect(visibleNotes(ready("now"))).toBe("now");
    expect(visibleNotes({ phase: "generating", previous: "before" })).toBe(
      "before",
    );
    expect(
      visibleNotes({ phase: "error", message: "m", previous: "before" }),
    ).toBe("before");
  });

  it("is null when there is nothing to show", () => {
    expect(visibleNotes(initialNotesState)).toBeNull();
    expect(visibleNotes({ phase: "loading" })).toBeNull();
    expect(visibleNotes({ phase: "generating", previous: null })).toBeNull();
  });
});

describe("notesFilename", () => {
  it("names the download after the meeting", () => {
    expect(notesFilename("abc123")).toBe("meeting-notes-abc123.md");
  });
});
