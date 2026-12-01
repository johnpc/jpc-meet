import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { backend } from "@meeting-sdk";
import {
  MeetingProviders,
  connectFakeMeeting,
  fakeStore,
} from "../../test/meeting";
import { fakeNotesFor } from "../../sdk/fake/backend";
import { useNotes } from "./NotesProvider";

type Hook = ReturnType<typeof renderHook<ReturnType<typeof useNotes>, void>>;

function renderNotes(): Hook {
  return renderHook(() => useNotes(), { wrapper: MeetingProviders });
}

/** Lets the fake backend's fixed delays (≤ 300 ms) elapse inside act. */
async function settle(ms = 400): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

async function startCaptions(hook: Hook): Promise<void> {
  let pending: Promise<void> = Promise.resolve();
  act(() => {
    pending = hook.result.current.toggleCaptions();
  });
  await act(async () => {
    await vi.advanceTimersByTimeAsync(100);
    await pending;
  });
}

describe("useNotes", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("throws outside NotesProvider", () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => renderHook(() => useNotes())).toThrow(
      "useNotes must be used within NotesProvider",
    );
    quiet.mockRestore();
  });

  it("starts with captions off, no lines and idle notes before the meeting has an id", async () => {
    const getNotes = vi.spyOn(backend, "getNotes");
    const hook = renderNotes();
    await settle(0);
    expect(hook.result.current.transcript).toEqual({
      status: "off",
      error: null,
      lines: [],
    });
    expect(hook.result.current.notes).toEqual({ phase: "idle" });
    expect(getNotes).not.toHaveBeenCalled();
  });

  describe("transcription events", () => {
    it("mirrors meeting-wide status and merges partial then final segments", async () => {
      const [ada] = connectFakeMeeting({ remotes: [{ name: "Ada Lovelace" }] });
      const hook = renderNotes();
      await settle(0);

      act(() => fakeStore.setTranscribing(true));
      expect(hook.result.current.transcript.status).toBe("on");

      let id = "";
      act(() => {
        id = fakeStore.speak(ada, "we should ship on friday", 1200);
      });
      expect(hook.result.current.transcript.lines).toEqual([
        {
          id,
          attendeeId: ada,
          text: "we should ship on friday",
          isPartial: false,
          startMs: 1200,
        },
      ]);

      act(() => fakeStore.setTranscribing(false));
      expect(hook.result.current.transcript.status).toBe("off");
    });

    it("stops listening when the provider unmounts", async () => {
      const [ada] = connectFakeMeeting();
      const hook = renderNotes();
      await settle(0);
      hook.unmount();
      expect(() => fakeStore.speak(ada, "nobody hears this")).not.toThrow();
    });

    it("clearTranscript empties the lines", async () => {
      const [ada] = connectFakeMeeting();
      const hook = renderNotes();
      await settle(0);
      act(() => {
        fakeStore.speak(ada, "hello");
      });
      expect(hook.result.current.transcript.lines).toHaveLength(1);
      act(() => hook.result.current.clearTranscript());
      expect(hook.result.current.transcript.lines).toEqual([]);
    });
  });

  describe("nameOf and transcriptText", () => {
    it("says You for yourself, the roster name for others and Someone for unknown speakers", async () => {
      const [ada] = connectFakeMeeting({ remotes: [{ name: "Ada Lovelace" }] });
      const hook = renderNotes();
      await settle(0);
      const { nameOf } = hook.result.current;
      expect(nameOf(fakeStore.getSnapshot().localAttendeeId)).toBe("You");
      expect(nameOf(ada)).toBe("Ada Lovelace");
      expect(nameOf(null)).toBe("Someone");
    });

    it("renders only final lines as Speaker: text", async () => {
      const [ada] = connectFakeMeeting({ remotes: [{ name: "Ada Lovelace" }] });
      const hook = renderNotes();
      await settle(0);
      act(() => {
        fakeStore.speak(
          fakeStore.getSnapshot().localAttendeeId,
          "shall we start",
        );
        fakeStore.speak(ada, "yes let us begin");
      });
      expect(hook.result.current.transcriptText()).toBe(
        "You: shall we start\nAda Lovelace: yes let us begin",
      );
    });
  });

  describe("toggleCaptions", () => {
    it("does nothing before the meeting has an id", async () => {
      const start = vi.spyOn(backend, "startTranscription");
      const hook = renderNotes();
      await act(() => hook.result.current.toggleCaptions());
      expect(hook.result.current.transcript.status).toBe("off");
      expect(start).not.toHaveBeenCalled();
    });

    it("walks off → starting → on → stopping → off through the backend", async () => {
      connectFakeMeeting();
      const hook = renderNotes();
      await settle(0);

      let pending: Promise<void> = Promise.resolve();
      act(() => {
        pending = hook.result.current.toggleCaptions();
      });
      expect(hook.result.current.transcript.status).toBe("starting");
      await act(async () => {
        await vi.advanceTimersByTimeAsync(100);
        await pending;
      });
      expect(hook.result.current.transcript.status).toBe("on");
      expect(fakeStore.getSnapshot().transcribing).toBe(true);

      act(() => {
        pending = hook.result.current.toggleCaptions();
      });
      expect(hook.result.current.transcript.status).toBe("stopping");
      await act(async () => {
        await vi.advanceTimersByTimeAsync(50);
        await pending;
      });
      expect(hook.result.current.transcript.status).toBe("off");
      expect(fakeStore.getSnapshot().transcribing).toBe(false);
    });

    it("reports the backend's error and can dismiss it, then try again", async () => {
      window.history.replaceState(null, "", "/?fake=nocaptions");
      connectFakeMeeting();
      const hook = renderNotes();
      await settle(0);

      await startCaptions(hook);
      expect(hook.result.current.transcript).toMatchObject({
        status: "error",
        error: "Live captions are not available right now.",
      });

      act(() => hook.result.current.dismissCaptionsError());
      expect(hook.result.current.transcript).toMatchObject({
        status: "off",
        error: null,
      });

      // From error (without dismissing) toggling tries to start again.
      await startCaptions(hook);
      expect(hook.result.current.transcript.status).toBe("error");
      await startCaptions(hook);
      expect(hook.result.current.transcript.status).toBe("error");
    });

    it("falls back to a generic message when the failure is not an Error", async () => {
      connectFakeMeeting();
      vi.spyOn(backend, "startTranscription").mockRejectedValue("offline");
      const hook = renderNotes();
      await settle(0);
      await startCaptions(hook);
      expect(hook.result.current.transcript).toMatchObject({
        status: "error",
        error: "Live captions failed",
      });
    });
  });

  describe("earlier notes", () => {
    it("loads notes saved earlier in this meeting when the meeting id appears", async () => {
      fakeStore.saveNotes("## From before the reload");
      connectFakeMeeting();
      const hook = renderNotes();
      expect(hook.result.current.notes).toEqual({ phase: "loading" });
      await settle(0);
      expect(hook.result.current.notes).toEqual({
        phase: "ready",
        notes: "## From before the reload",
        fromEarlier: true,
      });
    });

    it("returns to idle when nothing was saved or the lookup fails", async () => {
      connectFakeMeeting();
      const first = renderNotes();
      await settle(0);
      expect(first.result.current.notes).toEqual({ phase: "idle" });
      first.unmount();

      vi.spyOn(backend, "getNotes").mockRejectedValue(new Error("offline"));
      const second = renderNotes();
      await settle(0);
      expect(second.result.current.notes).toEqual({ phase: "idle" });
    });
  });

  describe("generateNotes", () => {
    it("does nothing before the meeting has an id", async () => {
      const generate = vi.spyOn(backend, "generateNotes");
      const hook = renderNotes();
      await act(() => hook.result.current.generateNotes());
      expect(hook.result.current.notes).toEqual({ phase: "idle" });
      expect(generate).not.toHaveBeenCalled();
    });

    it("summarizes the transcript, keeps the result and saves it for later", async () => {
      const [ada] = connectFakeMeeting({ remotes: [{ name: "Ada Lovelace" }] });
      const hook = renderNotes();
      await settle(0);
      act(() => {
        fakeStore.speak(ada, "we should ship on friday");
        fakeStore.speak(fakeStore.getSnapshot().localAttendeeId, "agreed");
      });

      let pending: Promise<void> = Promise.resolve();
      act(() => {
        pending = hook.result.current.generateNotes();
      });
      expect(hook.result.current.notes).toEqual({
        phase: "generating",
        previous: null,
      });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(300);
        await pending;
      });

      const expected = fakeNotesFor(
        "fake-meeting-test",
        "Ada Lovelace: we should ship on friday\nYou: agreed",
      );
      expect(hook.result.current.notes).toEqual({
        phase: "ready",
        notes: expected,
        fromEarlier: false,
      });
      expect(fakeStore.getSnapshot().savedNotes).toBe(expected);

      // Regenerating keeps the last good copy visible while the model works.
      act(() => {
        pending = hook.result.current.generateNotes();
      });
      expect(hook.result.current.notes).toEqual({
        phase: "generating",
        previous: expected,
      });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(300);
        await pending;
      });
      expect(hook.result.current.notes.phase).toBe("ready");
    });

    it("surfaces the backend's message when there is nothing to summarize", async () => {
      connectFakeMeeting();
      const hook = renderNotes();
      await settle(0);
      let pending: Promise<void> = Promise.resolve();
      act(() => {
        pending = hook.result.current.generateNotes();
      });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(300);
        await pending;
      });
      expect(hook.result.current.notes).toEqual({
        phase: "error",
        message: "the transcript is empty",
        previous: null,
      });
    });

    it("falls back to a generic message when the failure is not an Error", async () => {
      connectFakeMeeting();
      vi.spyOn(backend, "generateNotes").mockRejectedValue("quota");
      const hook = renderNotes();
      await settle(0);
      await act(() => hook.result.current.generateNotes());
      expect(hook.result.current.notes).toMatchObject({
        phase: "error",
        message: "Could not generate notes",
      });
    });
  });
});
