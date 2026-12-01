import { describe, expect, it } from "vitest";
import {
  LEAVE_MESSAGES,
  initialSessionState,
  sessionReducer,
  type LeaveReason,
  type SessionState,
} from "./sessionMachine";

const connecting: SessionState = { phase: "connecting", intent: "join", meetingId: "abc" };
const joined: SessionState = { phase: "joined", meetingId: "abc", reconnecting: false };
const left: SessionState = { phase: "left", meetingId: "abc", reason: "left" };

describe("sessionReducer", () => {
  it("starts idle with no error", () => {
    expect(initialSessionState).toEqual({ phase: "idle", error: null });
  });

  describe("CONNECT", () => {
    it("moves idle to connecting and remembers the intent and meeting id", () => {
      expect(sessionReducer(initialSessionState, { type: "CONNECT", intent: "start", meetingId: "abc" })).toEqual(
        connecting.phase === "connecting" ? { phase: "connecting", intent: "start", meetingId: "abc" } : null,
      );
    });

    it("lets a left user rejoin", () => {
      expect(sessionReducer(left, { type: "CONNECT", intent: "join", meetingId: "xyz" })).toEqual({
        phase: "connecting",
        intent: "join",
        meetingId: "xyz",
      });
    });

    it("ignores a second connect while already connecting or joined", () => {
      expect(sessionReducer(connecting, { type: "CONNECT", intent: "join", meetingId: "other" })).toBe(connecting);
      expect(sessionReducer(joined, { type: "CONNECT", intent: "join", meetingId: "other" })).toBe(joined);
    });
  });

  describe("CONNECTED", () => {
    it("moves connecting to joined and clears reconnecting", () => {
      expect(sessionReducer(connecting, { type: "CONNECTED" })).toEqual(joined);
    });

    it("is ignored outside connecting", () => {
      expect(sessionReducer(initialSessionState, { type: "CONNECTED" })).toBe(initialSessionState);
      expect(sessionReducer(joined, { type: "CONNECTED" })).toBe(joined);
    });
  });

  describe("CONNECT_FAILED", () => {
    it("returns to idle carrying the error message", () => {
      expect(sessionReducer(connecting, { type: "CONNECT_FAILED", message: "nope" })).toEqual({
        phase: "idle",
        error: "nope",
      });
    });

    it("is ignored outside connecting", () => {
      expect(sessionReducer(joined, { type: "CONNECT_FAILED", message: "nope" })).toBe(joined);
    });
  });

  describe("VALIDATION_FAILED", () => {
    it("records the message while idle", () => {
      expect(sessionReducer(initialSessionState, { type: "VALIDATION_FAILED", message: "bad pin" })).toEqual({
        phase: "idle",
        error: "bad pin",
      });
    });

    it("is ignored once a connection is in flight", () => {
      expect(sessionReducer(connecting, { type: "VALIDATION_FAILED", message: "bad pin" })).toBe(connecting);
    });
  });

  describe("RECONNECTING / RECONNECTED", () => {
    it("flags and clears reconnecting while joined", () => {
      const reconnecting = sessionReducer(joined, { type: "RECONNECTING" });
      expect(reconnecting).toEqual({ ...joined, reconnecting: true });
      expect(sessionReducer(reconnecting, { type: "RECONNECTED" })).toEqual(joined);
    });

    it("are ignored when not joined", () => {
      expect(sessionReducer(initialSessionState, { type: "RECONNECTING" })).toBe(initialSessionState);
      expect(sessionReducer(connecting, { type: "RECONNECTED" })).toBe(connecting);
    });
  });

  describe("DISCONNECTED", () => {
    it("moves joined to left with the given reason", () => {
      expect(sessionReducer(joined, { type: "DISCONNECTED", reason: "ended" })).toEqual({
        phase: "left",
        meetingId: "abc",
        reason: "ended",
      });
    });

    it("is ignored when not joined", () => {
      expect(sessionReducer(connecting, { type: "DISCONNECTED", reason: "failed" })).toBe(connecting);
      expect(sessionReducer(left, { type: "DISCONNECTED", reason: "failed" })).toBe(left);
    });
  });

  it("RESET returns to the initial state from anywhere", () => {
    expect(sessionReducer(left, { type: "RESET" })).toBe(initialSessionState);
    expect(sessionReducer(joined, { type: "RESET" })).toBe(initialSessionState);
  });
});

describe("LEAVE_MESSAGES", () => {
  it("has a title and detail for every leave reason", () => {
    const reasons: LeaveReason[] = ["left", "ended", "failed", "joined-elsewhere"];
    for (const reason of reasons) {
      expect(LEAVE_MESSAGES[reason].title.length).toBeGreaterThan(0);
      expect(LEAVE_MESSAGES[reason].detail.length).toBeGreaterThan(0);
    }
    expect(LEAVE_MESSAGES.ended.title).toBe("The meeting has ended");
    expect(LEAVE_MESSAGES["joined-elsewhere"].title).toBe("Joined from another device");
  });
});
