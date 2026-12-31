import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { FakeMeetingStore, LOCAL_ATTENDEE_ID, initialFakeState } from "./store";

describe("FakeMeetingStore", () => {
  let store: FakeMeetingStore;

  beforeEach(() => {
    store = new FakeMeetingStore();
  });

  describe("snapshots and listeners", () => {
    it("starts idle with no attendees, tiles or share", () => {
      expect(store.getSnapshot()).toEqual(initialFakeState());
      expect(store.getSnapshot().localAttendeeId).toBe(LOCAL_ATTENDEE_ID);
    });

    it("notifies subscribers on every mutation and stops after unsubscribe", () => {
      const listener = vi.fn();
      const unsubscribe = store.subscribe(listener);
      store.connect("m1", "Me");
      expect(listener).toHaveBeenCalledTimes(1);
      unsubscribe();
      store.markConnected();
      expect(listener).toHaveBeenCalledTimes(1);
    });

    it("publishes a new immutable snapshot per mutation", () => {
      const before = store.getSnapshot();
      store.toggleLocalMute();
      const after = store.getSnapshot();
      expect(after).not.toBe(before);
      expect(before.localMuted).toBe(false);
      expect(after.localMuted).toBe(true);
    });

    it("reset returns to the initial state, clears topics and notifies listeners", () => {
      const listener = vi.fn();
      const handler = vi.fn();
      store.subscribe(listener);
      store.connect("m1", "Me");
      store.markConnected();
      store.addAttendee("Ada");
      store.subscribeTopic("t", handler);
      listener.mockClear();

      store.reset();

      expect(store.getSnapshot()).toEqual(initialFakeState());
      expect(listener).toHaveBeenCalledTimes(1);
      store.receive("t", "hello");
      expect(handler).not.toHaveBeenCalled();
      // Counters restart so ids are deterministic again.
      expect(store.addAttendee("Grace")).toBe("attendee-1");
    });
  });

  describe("connection lifecycle", () => {
    it("connect records the meeting and local name while connecting", () => {
      store.connect("meeting-42", "Alice");
      expect(store.getSnapshot()).toMatchObject({
        connection: "connecting",
        meetingId: "meeting-42",
        localName: "Alice",
      });
    });

    it("markConnected and setConnection update the status", () => {
      store.connect("m", "A");
      store.markConnected();
      expect(store.getSnapshot().connection).toBe("connected");
      store.setConnection("reconnecting");
      expect(store.getSnapshot().connection).toBe("reconnecting");
    });

    it("leave clears everything except the deny-share flag and reports left", () => {
      store.connect("m", "A");
      store.markConnected();
      store.addAttendee("Ada");
      store.setDenyShare(true);
      store.leave();
      expect(store.getSnapshot()).toEqual({
        ...initialFakeState(),
        connection: "left",
        denyShare: true,
      });
    });

    it("endMeeting empties the room and reports ended", () => {
      store.connect("m", "A");
      store.markConnected();
      const ada = store.addAttendee("Ada");
      store.startRemoteShare(ada);
      store.endMeeting();
      expect(store.getSnapshot()).toMatchObject({
        connection: "ended",
        attendees: [],
        tiles: [],
        contentShare: null,
        meetingId: "m",
      });
    });
  });

  describe("roster and tiles", () => {
    it("addAttendee assigns sequential ids and a video tile only when the camera is on", () => {
      const ada = store.addAttendee("Ada", true);
      const grace = store.addAttendee("Grace", false);
      expect(ada).toBe("attendee-1");
      expect(grace).toBe("attendee-2");
      const { attendees, tiles } = store.getSnapshot();
      expect(attendees.map((a) => a.name)).toEqual(["Ada", "Grace"]);
      expect(attendees[1].status.videoEnabled).toBe(false);
      expect(tiles).toEqual([{ tileId: 1, attendeeId: ada, isContent: false }]);
    });

    it("addAttendee defaults to camera on", () => {
      store.addAttendee("Ada");
      expect(store.getSnapshot().tiles).toHaveLength(1);
    });

    it("removeAttendee drops the attendee, their tiles and their share", () => {
      const ada = store.addAttendee("Ada");
      const grace = store.addAttendee("Grace");
      store.startRemoteShare(ada);
      store.removeAttendee(ada);
      const state = store.getSnapshot();
      expect(state.attendees.map((a) => a.id)).toEqual([grace]);
      expect(state.tiles.every((t) => t.attendeeId === grace)).toBe(true);
      expect(state.contentShare).toBeNull();
    });

    it("removeAttendee keeps another attendee's share", () => {
      const ada = store.addAttendee("Ada");
      const grace = store.addAttendee("Grace");
      store.startRemoteShare(grace);
      store.removeAttendee(ada);
      expect(store.getSnapshot().contentShare?.attendeeId).toBe(grace);
    });

    it("setAttendeeVideo adds a tile when enabling and removes it when disabling", () => {
      const ada = store.addAttendee("Ada", false);
      store.setAttendeeVideo(ada, true);
      expect(store.getSnapshot().tiles).toHaveLength(1);
      expect(store.getSnapshot().attendees[0].status.videoEnabled).toBe(true);
      // Enabling again must not duplicate the tile.
      store.setAttendeeVideo(ada, true);
      expect(store.getSnapshot().tiles).toHaveLength(1);
      store.setAttendeeVideo(ada, false);
      expect(store.getSnapshot().tiles).toHaveLength(0);
      expect(store.getSnapshot().attendees[0].status.videoEnabled).toBe(false);
    });

    it("disabling video keeps the attendee's content tile", () => {
      const ada = store.addAttendee("Ada", true);
      store.startRemoteShare(ada);
      store.setAttendeeVideo(ada, false);
      const { tiles } = store.getSnapshot();
      expect(tiles).toHaveLength(0);
      expect(store.getSnapshot().contentShare?.attendeeId).toBe(ada);
    });

    it("setAttendeeMuted flips only that attendee's mute flag", () => {
      const ada = store.addAttendee("Ada");
      const grace = store.addAttendee("Grace");
      store.setAttendeeMuted(ada, true);
      const [a, g] = store.getSnapshot().attendees;
      expect(a.id).toBe(ada);
      expect(a.status.muted).toBe(true);
      expect(g.id).toBe(grace);
      expect(g.status.muted).toBe(false);
    });

    it("roster omits the local user until connected and includes every remote", () => {
      store.connect("m", "Me");
      const ada = store.addAttendee("Ada");
      expect(Object.keys(store.roster())).toEqual([ada]);
      store.markConnected();
      expect(store.roster()).toEqual({
        [LOCAL_ATTENDEE_ID]: {
          chimeAttendeeId: LOCAL_ATTENDEE_ID,
          externalUserId: "Me#local",
          name: "Me",
        },
        [ada]: {
          chimeAttendeeId: ada,
          externalUserId: `Ada#${ada}`,
          name: "Ada",
        },
      });
      store.setConnection("reconnecting");
      expect(store.roster()[LOCAL_ATTENDEE_ID]).toBeDefined();
    });
  });

  describe("local media", () => {
    it("toggles video, mute and speaker independently", () => {
      store.toggleLocalVideo();
      store.toggleLocalMute();
      store.toggleAudio();
      expect(store.getSnapshot()).toMatchObject({
        localVideoEnabled: true,
        localMuted: true,
        audioOn: false,
      });
      store.toggleLocalVideo();
      expect(store.getSnapshot().localVideoEnabled).toBe(false);
    });

    it("setLocalMuted sets the mute flag explicitly", () => {
      store.setLocalMuted(true);
      expect(store.getSnapshot().localMuted).toBe(true);
      store.setLocalMuted(true);
      expect(store.getSnapshot().localMuted).toBe(true);
      store.setLocalMuted(false);
      expect(store.getSnapshot().localMuted).toBe(false);
    });
  });

  describe("content share", () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    it("startRemoteShare marks the presenter and stopRemoteShare clears it", () => {
      const ada = store.addAttendee("Ada");
      store.startRemoteShare(ada);
      expect(store.getSnapshot().contentShare).toEqual({
        tileId: 2,
        attendeeId: ada,
        paused: false,
      });
      expect(store.getSnapshot().attendees[0].status.sharingContent).toBe(true);
      expect(store.isLocalSharing()).toBe(false);
      store.stopRemoteShare();
      expect(store.getSnapshot().contentShare).toBeNull();
      expect(store.getSnapshot().attendees[0].status.sharingContent).toBe(
        false,
      );
    });

    it("stopRemoteShare is a safe no-op when nobody is sharing", () => {
      store.addAttendee("Ada");
      const before = store.getSnapshot().attendees;
      store.stopRemoteShare();
      expect(store.getSnapshot().contentShare).toBeNull();
      expect(store.getSnapshot().attendees).toBe(before);
    });

    it("toggleLocalShare goes loading then sharing after the picker delay", async () => {
      const promise = store.toggleLocalShare();
      expect(store.getSnapshot().localShareLoading).toBe(true);
      await vi.advanceTimersByTimeAsync(150);
      await promise;
      expect(store.getSnapshot().localShareLoading).toBe(false);
      expect(store.getSnapshot().contentShare).toEqual({
        tileId: 1,
        attendeeId: LOCAL_ATTENDEE_ID,
        paused: false,
      });
      expect(store.isLocalSharing()).toBe(true);
    });

    it("toggleLocalShare while sharing stops the share immediately", async () => {
      const first = store.toggleLocalShare();
      await vi.advanceTimersByTimeAsync(150);
      await first;
      await store.toggleLocalShare();
      expect(store.getSnapshot().contentShare).toBeNull();
    });

    it("toggleLocalShare while still loading cancels the pending share", async () => {
      const first = store.toggleLocalShare();
      await store.toggleLocalShare();
      expect(store.getSnapshot().localShareLoading).toBe(false);
      await vi.advanceTimersByTimeAsync(150);
      await first;
      expect(store.getSnapshot().contentShare).toBeNull();
    });

    it("toggleLocalShare rejects with NotAllowedError when sharing is denied", async () => {
      store.setDenyShare(true);
      await expect(store.toggleLocalShare()).rejects.toMatchObject({
        name: "NotAllowedError",
        message: "Permission denied",
      });
      expect(store.getSnapshot().localShareLoading).toBe(false);
    });

    it("togglePauseLocalShare only applies to the local share", async () => {
      store.togglePauseLocalShare();
      expect(store.getSnapshot().contentShare).toBeNull();

      const ada = store.addAttendee("Ada");
      store.startRemoteShare(ada);
      store.togglePauseLocalShare();
      expect(store.getSnapshot().contentShare?.paused).toBe(false);
      store.stopRemoteShare();

      const p = store.toggleLocalShare();
      await vi.advanceTimersByTimeAsync(150);
      await p;
      store.togglePauseLocalShare();
      expect(store.getSnapshot().contentShare?.paused).toBe(true);
      store.togglePauseLocalShare();
      expect(store.getSnapshot().contentShare?.paused).toBe(false);
    });
  });

  describe("data messages", () => {
    it("delivers received text to the topic's subscriber", () => {
      const handler = vi.fn();
      store.subscribeTopic("chat", handler);
      store.receive("chat", "hi");
      expect(handler).toHaveBeenCalledWith("hi");
    });

    it("ignores messages on topics nobody listens to", () => {
      expect(() => store.receive("nope", "x")).not.toThrow();
    });

    it("unsubscribe removes the handler only if it is still the active one", () => {
      const first = vi.fn();
      const second = vi.fn();
      const unsubFirst = store.subscribeTopic("t", first);
      store.subscribeTopic("t", second);
      unsubFirst();
      store.receive("t", "a");
      expect(second).toHaveBeenCalledWith("a");
      expect(first).not.toHaveBeenCalled();
    });

    it("unsubscribe of the active handler silences the topic", () => {
      const handler = vi.fn();
      const unsub = store.subscribeTopic("t", handler);
      unsub();
      store.receive("t", "a");
      expect(handler).not.toHaveBeenCalled();
    });

    it("local sends are not echoed back to subscribers", () => {
      const handler = vi.fn();
      store.subscribeTopic("t", handler);
      store.send("t", "mine");
      expect(handler).not.toHaveBeenCalled();
    });
  });

  describe("microphone activity", () => {
    it("emits speaking / quiet to subscribers of that attendee only", () => {
      const ada = store.addAttendee("Ada", false);
      const grace = store.addAttendee("Grace", false);
      const onAda = vi.fn();
      const onGrace = vi.fn();
      store.subscribeSpeaking(ada, onAda);
      store.subscribeSpeaking(grace, onGrace);
      store.setSpeaking(ada, true);
      store.setSpeaking(ada, false);
      expect(onAda.mock.calls.map((c) => c[0])).toEqual(["speaking", "quiet"]);
      expect(onGrace).not.toHaveBeenCalled();
    });

    it("a muted attendee only ever reports muted, and muting announces itself", () => {
      const ada = store.addAttendee("Ada", false);
      const handler = vi.fn();
      store.subscribeSpeaking(ada, handler);
      store.setAttendeeMuted(ada, true);
      store.setSpeaking(ada, true);
      store.setAttendeeMuted(ada, false);
      store.setSpeaking(ada, true);
      expect(handler.mock.calls.map((c) => c[0])).toEqual([
        "muted",
        "muted",
        "speaking",
      ]);
    });

    it("covers the local attendee, including mute toggles", () => {
      const handler = vi.fn();
      store.subscribeSpeaking(LOCAL_ATTENDEE_ID, handler);
      store.setSpeaking(LOCAL_ATTENDEE_ID, true);
      store.toggleLocalMute();
      store.setSpeaking(LOCAL_ATTENDEE_ID, true);
      store.toggleLocalMute();
      store.setSpeaking(LOCAL_ATTENDEE_ID, true);
      expect(handler.mock.calls.map((c) => c[0])).toEqual([
        "speaking",
        "muted",
        "muted",
        "speaking",
      ]);
      expect(store.isMuted("nobody")).toBe(false);
    });

    it("unsubscribe stops delivery, reset forgets everyone, unknown ids are harmless", () => {
      const ada = store.addAttendee("Ada", false);
      const handler = vi.fn();
      const unsubscribe = store.subscribeSpeaking(ada, handler);
      unsubscribe();
      store.setSpeaking(ada, true);
      expect(handler).not.toHaveBeenCalled();
      store.subscribeSpeaking(ada, handler);
      store.reset();
      store.setSpeaking(ada, true);
      expect(() => store.setSpeaking("ghost", true)).not.toThrow();
      expect(handler).not.toHaveBeenCalled();
    });
  });

  describe("live transcription", () => {
    it("setTranscribing flips the meeting-wide flag and broadcasts the status", () => {
      const handler = vi.fn();
      store.subscribeTranscription(handler);
      store.setTranscribing(true);
      expect(store.getSnapshot().transcribing).toBe(true);
      expect(handler).toHaveBeenCalledWith({ kind: "status", on: true });
      store.setTranscribing(false);
      expect(store.getSnapshot().transcribing).toBe(false);
      expect(handler).toHaveBeenLastCalledWith({ kind: "status", on: false });
    });

    it("speak emits a partial with the first half, then the final, sharing one resultId", () => {
      const handler = vi.fn();
      store.subscribeTranscription(handler);
      const id = store.speak("attendee-1", "one two three four", 1000);
      expect(id).toBe("result-1");
      expect(handler.mock.calls.map((c) => c[0])).toEqual([
        {
          kind: "segment",
          segment: {
            resultId: "result-1",
            attendeeId: "attendee-1",
            startMs: 1000,
            text: "one two",
            isPartial: true,
            endMs: 1800,
          },
        },
        {
          kind: "segment",
          segment: {
            resultId: "result-1",
            attendeeId: "attendee-1",
            startMs: 1000,
            text: "one two three four",
            isPartial: false,
            endMs: 2600,
          },
        },
      ]);
    });

    it("speak keeps at least one word in the partial and numbers results sequentially", () => {
      const handler = vi.fn();
      store.subscribeTranscription(handler);
      expect(store.speak("attendee-1", "hi")).toBe("result-1");
      expect(handler.mock.calls[0][0].segment).toMatchObject({
        text: "hi",
        isPartial: true,
        startMs: 0,
      });
      expect(store.speak("attendee-2", "a b c")).toBe("result-2");
      expect(handler.mock.calls[2][0].segment).toMatchObject({
        text: "a b",
        isPartial: true,
      });
    });

    it("unsubscribing stops delivery and reset clears every handler and the result counter", () => {
      const first = vi.fn();
      const second = vi.fn();
      const unsubscribe = store.subscribeTranscription(first);
      store.subscribeTranscription(second);
      store.speak("attendee-1", "x");
      unsubscribe();
      store.setTranscribing(true);
      expect(first).toHaveBeenCalledTimes(2);
      expect(second).toHaveBeenCalledTimes(3);

      store.reset();
      store.setTranscribing(true);
      expect(second).toHaveBeenCalledTimes(3);
      expect(store.speak("attendee-1", "again")).toBe("result-1");
    });

    it("saveNotes persists the generated notes in the snapshot", () => {
      expect(store.getSnapshot().savedNotes).toBeNull();
      store.saveNotes("## Notes");
      expect(store.getSnapshot().savedNotes).toBe("## Notes");
      store.reset();
      expect(store.getSnapshot().savedNotes).toBeNull();
    });
  });
});
