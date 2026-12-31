import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  type ReactNode,
} from "react";
import { useMeetingSession, useRoster, useSpeaking } from "@meeting-sdk";
import {
  initialSpeakingState,
  isSpeaking,
  nextDeadline,
  speakingIds,
  speakingReducer,
  type SpeakingEvent,
  type SpeakingState,
} from "./speakingMachine";

export interface SpeakingContextValue {
  /** Attendees lit up right now (smoothed), most recent first. */
  speakers: string[];
  /** The attendee an automatic spotlight follows (sticky, see speakingMachine). */
  activeSpeaker: string | null;
  isSpeaking: (attendeeId: string | null) => boolean;
}

const SpeakingContext = createContext<SpeakingContextValue | null>(null);

/** Subscribes to every roster member's microphone activity and feeds the reducer. */
function useRosterSignals(
  attendeeIds: string[],
  dispatch: (event: SpeakingEvent) => void,
): void {
  const { subscribe } = useSpeaking();
  const joined = attendeeIds.join("|");
  useEffect(() => {
    const ids = joined ? joined.split("|") : [];
    const unsubscribes = ids.map((attendeeId) =>
      subscribe(attendeeId, (level) =>
        dispatch({ type: "SIGNAL", attendeeId, level, now: Date.now() }),
      ),
    );
    return () => unsubscribes.forEach((u) => u());
  }, [joined, subscribe, dispatch]);
}

/** Re-evaluates at the next ring expiry / hysteresis deadline without a new signal. */
function useDeadlineTick(
  state: SpeakingState,
  dispatch: (event: SpeakingEvent) => void,
): void {
  const deadline = nextDeadline(state);
  useEffect(() => {
    if (deadline === null) return;
    const timer = setTimeout(
      () => dispatch({ type: "TICK", now: Date.now() }),
      Math.max(0, deadline - Date.now()) + 1,
    );
    return () => clearTimeout(timer);
  }, [deadline, dispatch]);
}

export function SpeakingProvider({
  children,
}: {
  children: ReactNode;
}): JSX.Element {
  const roster = useRoster();
  const { localAttendeeId } = useMeetingSession();
  const [state, dispatch] = useReducer(speakingReducer, initialSpeakingState);
  const attendeeIds = useMemo(() => Object.keys(roster), [roster]);
  const joined = attendeeIds.join("|");

  useEffect(() => {
    dispatch({
      type: "ATTENDEES_CHANGED",
      attendeeIds: joined ? joined.split("|") : [],
      localAttendeeId,
      now: Date.now(),
    });
  }, [joined, localAttendeeId]);
  useRosterSignals(attendeeIds, dispatch);
  useDeadlineTick(state, dispatch);

  const value = useMemo<SpeakingContextValue>(
    () => ({
      speakers: speakingIds(state),
      activeSpeaker: state.activeSpeaker,
      isSpeaking: (id) => isSpeaking(state, id),
    }),
    [state],
  );
  return (
    <SpeakingContext.Provider value={value}>
      {children}
    </SpeakingContext.Provider>
  );
}

export function useSpeakingContext(): SpeakingContextValue {
  const ctx = useContext(SpeakingContext);
  if (!ctx)
    throw new Error("useSpeakingContext must be used within SpeakingProvider");
  return ctx;
}
