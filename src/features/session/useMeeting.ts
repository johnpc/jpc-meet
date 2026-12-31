import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { backend, useConnectionStatus, useMeetingSession } from "@meeting-sdk";
import type { ConnectionStatus } from "../../sdk/contract";
import {
  generateMeetingPin,
  isValidMeetingName,
  parseMeetingPinFromPath,
} from "../../utils/meeting";
import { generateAttendeeName } from "../../utils/attendee";
import { rememberMeeting } from "../recents/recentStore";
import {
  initialSessionState,
  sessionReducer,
  type JoinIntent,
  type LeaveReason,
  type SessionState,
} from "./sessionMachine";

export interface UseMeetingResult {
  session: SessionState;
  attendeeName: string;
  setAttendeeName: (name: string) => void;
  startMeeting: () => Promise<void>;
  joinMeeting: (meetingPin: string, intent?: JoinIntent) => Promise<void>;
  leaveMeeting: () => Promise<void>;
  goHome: () => void;
}

export const INVALID_PIN_MESSAGE =
  "Invalid meeting PIN. Only letters, numbers, underscores and dashes are allowed.";

const TERMINAL: Partial<Record<ConnectionStatus, LeaveReason>> = {
  ended: "ended",
  left: "left",
  failed: "failed",
  "joined-elsewhere": "joined-elsewhere",
};

export function sanitizeName(name: string): string {
  return name.replace(/#/g, "");
}

export const MAX_NAME_LENGTH = 40;

/**
 * Display name to join with. `?name=` lets a client pick it up front (a TV or a
 * printer bot joining via a link); otherwise a random "Adjective Animal".
 */
export function initialAttendeeName(
  search = window.location.search,
  fallback: () => string = generateAttendeeName,
): string {
  const requested = new URLSearchParams(search).get("name") ?? "";
  const clean = sanitizeName(requested).trim().slice(0, MAX_NAME_LENGTH).trim();
  return clean.length ? clean : fallback();
}

/**
 * Whether to join with the microphone muted. `?muted=1` (or `true`; alias
 * `?join_muted=`) suits people already in a room whose TV has the mic, and bots.
 */
export function joinsMuted(search = window.location.search): boolean {
  const params = new URLSearchParams(search);
  const value = params.get("muted") ?? params.get("join_muted");
  return value === "1" || value === "true";
}

/** Keeps any query string (e.g. the demo `?fake=` scenario) so reloads behave the same. */
export function meetingPath(
  meetingId: string | null,
  search = window.location.search,
): string {
  return `${meetingId ? `/${meetingId}` : "/"}${search}`;
}

export function useMeeting(): UseMeetingResult {
  const [session, dispatch] = useReducer(sessionReducer, initialSessionState);
  const connection = useConnectionStatus();
  const { join, leave } = useMeetingSession();
  const nameRef = useRef(initialAttendeeName());
  const [attendeeName, setNameState] = useState(nameRef.current);

  const setAttendeeName = useCallback((name: string) => {
    const clean = sanitizeName(name);
    nameRef.current = clean;
    setNameState(clean);
  }, []);

  const joinMeeting = useCallback(
    async (meetingPin: string, intent: JoinIntent = "join") => {
      if (!isValidMeetingName(meetingPin)) {
        dispatch({ type: "VALIDATION_FAILED", message: INVALID_PIN_MESSAGE });
        return;
      }
      dispatch({ type: "CONNECT", intent, meetingId: meetingPin });
      try {
        const fields = await backend.getMeetingMetadata(
          meetingPin,
          nameRef.current,
        );
        await join(fields, { muted: joinsMuted() });
        dispatch({ type: "CONNECTED" });
        rememberMeeting(meetingPin);
        window.history.replaceState(null, "", meetingPath(meetingPin));
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Failed to join meeting.";
        dispatch({ type: "CONNECT_FAILED", message });
      }
    },
    [join],
  );

  const startMeeting = useCallback(
    () => joinMeeting(generateMeetingPin(), "start"),
    [joinMeeting],
  );

  const leaveMeeting = useCallback(async () => {
    await leave();
    dispatch({ type: "DISCONNECTED", reason: "left" });
  }, [leave]);

  const goHome = useCallback(() => {
    window.history.replaceState(null, "", meetingPath(null));
    dispatch({ type: "RESET" });
  }, []);

  // Mirror the SDK's connection status into the session machine.
  useEffect(() => {
    if (session.phase !== "joined") return;
    const reason = TERMINAL[connection];
    if (reason) dispatch({ type: "DISCONNECTED", reason });
    else if (connection === "reconnecting") dispatch({ type: "RECONNECTING" });
    else if (connection === "connected") dispatch({ type: "RECONNECTED" });
  }, [connection, session.phase]);

  // Deep link: /<pin> joins immediately.
  const autoJoined = useRef(false);
  useEffect(() => {
    if (autoJoined.current) return;
    autoJoined.current = true;
    const pin = parseMeetingPinFromPath(window.location.pathname);
    if (pin.length) void joinMeeting(pin, "auto");
  }, [joinMeeting]);

  return {
    session,
    attendeeName,
    setAttendeeName,
    startMeeting,
    joinMeeting,
    leaveMeeting,
    goHome,
  };
}
