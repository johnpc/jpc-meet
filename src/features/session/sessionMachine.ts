/**
 * Meeting lifecycle. Replaces the implicit (joinedMeetingId, loadingAction,
 * error) triple with one explicit state so every screen has a single owner.
 *
 *   idle ──CONNECT──▶ connecting ──CONNECTED──▶ joined ──DISCONNECTED──▶ left
 *     ▲                   │ CONNECT_FAILED                      │  REJOIN ─▶ connecting
 *     └──── RESET ────────┴─ error                              └─ RESET ─▶ idle
 */
export type JoinIntent = "start" | "join" | "auto";

export type LeaveReason = "left" | "ended" | "failed" | "joined-elsewhere";

export type SessionState =
  | { phase: "idle"; error: string | null }
  | { phase: "connecting"; intent: JoinIntent; meetingId: string }
  | { phase: "joined"; meetingId: string; reconnecting: boolean }
  | { phase: "left"; meetingId: string; reason: LeaveReason };

export type SessionEvent =
  | { type: "CONNECT"; intent: JoinIntent; meetingId: string }
  | { type: "CONNECTED" }
  | { type: "CONNECT_FAILED"; message: string }
  | { type: "VALIDATION_FAILED"; message: string }
  | { type: "RECONNECTING" }
  | { type: "RECONNECTED" }
  | { type: "DISCONNECTED"; reason: LeaveReason }
  | { type: "RESET" };

export const initialSessionState: SessionState = { phase: "idle", error: null };

export function sessionReducer(state: SessionState, event: SessionEvent): SessionState {
  switch (event.type) {
    case "CONNECT":
      if (state.phase === "joined" || state.phase === "connecting") return state;
      return { phase: "connecting", intent: event.intent, meetingId: event.meetingId };
    case "CONNECTED":
      if (state.phase !== "connecting") return state;
      return { phase: "joined", meetingId: state.meetingId, reconnecting: false };
    case "CONNECT_FAILED":
      if (state.phase !== "connecting") return state;
      return { phase: "idle", error: event.message };
    case "VALIDATION_FAILED":
      if (state.phase !== "idle") return state;
      return { phase: "idle", error: event.message };
    case "RECONNECTING":
    case "RECONNECTED":
      if (state.phase !== "joined") return state;
      return { ...state, reconnecting: event.type === "RECONNECTING" };
    case "DISCONNECTED":
      if (state.phase !== "joined") return state;
      return { phase: "left", meetingId: state.meetingId, reason: event.reason };
    case "RESET":
      return initialSessionState;
  }
}

export const LEAVE_MESSAGES: Record<LeaveReason, { title: string; detail: string }> = {
  left: { title: "You left the meeting", detail: "Rejoin any time with the same link." },
  ended: { title: "The meeting has ended", detail: "The host ended this meeting for everyone." },
  failed: {
    title: "Connection lost",
    detail: "We couldn't keep the call connected. Check your network and rejoin.",
  },
  "joined-elsewhere": {
    title: "Joined from another device",
    detail: "This meeting is now active on another device.",
  },
};
