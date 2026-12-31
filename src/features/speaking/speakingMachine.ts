/**
 * Who is speaking, smoothed, and who the spotlight should follow.
 *
 * Chime volume updates flicker several times a second, so an attendee counts
 * as speaking for SPEAKING_HOLD_MS after the last "speaking" signal. The
 * active speaker (the tile an automatic spotlight follows) is stickier: it
 * only moves once the current one has been quiet for SPOTLIGHT_SWITCH_QUIET_MS,
 * so two people trading short sentences do not make the stage ping-pong.
 * Remote speakers beat the local tile; a remote who speaks always displaces
 * a local active speaker at once.
 *
 *   SIGNAL speaking  → lastHeard[id] = now, re-evaluate active speaker
 *   SIGNAL quiet     → nothing (the hold timer handles it)
 *   SIGNAL muted     → forget id (ring off immediately)
 *   TICK             → advance the clock, re-evaluate (rings expire, hysteresis elapses)
 *   ATTENDEES_CHANGED→ forget who left, drop a departed active speaker
 *
 * Every event carries `now` so the reducer is pure and tests need no timers.
 */
import type { SpeakingLevel } from "../../sdk/contract";

export const SPEAKING_HOLD_MS = 1500;
export const SPOTLIGHT_SWITCH_QUIET_MS = 1000;

export interface SpeakingState {
  /** Wall-clock ms of the last "speaking" signal per attendee. */
  lastHeard: Record<string, number>;
  /** The tile an automatic spotlight follows; sticky while they are talking. */
  activeSpeaker: string | null;
  localAttendeeId: string | null;
  /** Clock of the last event; `speakingIds` is derived from it. */
  now: number;
}

export type SpeakingEvent =
  | { type: "SIGNAL"; attendeeId: string; level: SpeakingLevel; now: number }
  | { type: "TICK"; now: number }
  | {
      type: "ATTENDEES_CHANGED";
      attendeeIds: string[];
      localAttendeeId: string | null;
      now: number;
    };

export const initialSpeakingState: SpeakingState = {
  lastHeard: {},
  activeSpeaker: null,
  localAttendeeId: null,
  now: 0,
};

function heardAt(state: SpeakingState, id: string): number {
  return state.lastHeard[id] ?? Number.NEGATIVE_INFINITY;
}

export function isSpeaking(state: SpeakingState, id: string | null): boolean {
  if (id === null) return false;
  return state.now - heardAt(state, id) < SPEAKING_HOLD_MS;
}

/** Attendees currently lit up, most recent first. */
export function speakingIds(state: SpeakingState): string[] {
  return Object.keys(state.lastHeard)
    .filter((id) => isSpeaking(state, id))
    .sort((a, b) => heardAt(state, b) - heardAt(state, a));
}

/** The most recent speaker, preferring remote attendees over the local one. */
function preferredSpeaker(state: SpeakingState): string | null {
  const speakers = speakingIds(state);
  const remote = speakers.filter((id) => id !== state.localAttendeeId);
  return remote[0] ?? speakers[0] ?? null;
}

function shouldSwitch(state: SpeakingState, candidate: string): boolean {
  const current = state.activeSpeaker;
  if (current === null || current === candidate) return true;
  if (current === state.localAttendeeId) return true;
  return state.now - heardAt(state, current) >= SPOTLIGHT_SWITCH_QUIET_MS;
}

function updateActiveSpeaker(state: SpeakingState): SpeakingState {
  const candidate = preferredSpeaker(state);
  if (candidate === null || !shouldSwitch(state, candidate)) return state;
  return { ...state, activeSpeaker: candidate };
}

function signal(
  state: SpeakingState,
  attendeeId: string,
  level: SpeakingLevel,
): SpeakingState {
  if (level === "quiet") return state;
  const lastHeard = { ...state.lastHeard };
  if (level === "muted") delete lastHeard[attendeeId];
  else lastHeard[attendeeId] = state.now;
  return updateActiveSpeaker({ ...state, lastHeard });
}

function attendeesChanged(
  state: SpeakingState,
  attendeeIds: string[],
  localAttendeeId: string | null,
): SpeakingState {
  const lastHeard: Record<string, number> = {};
  for (const id of attendeeIds) {
    if (id in state.lastHeard) lastHeard[id] = state.lastHeard[id];
  }
  const activeSpeaker =
    state.activeSpeaker && attendeeIds.includes(state.activeSpeaker)
      ? state.activeSpeaker
      : null;
  return updateActiveSpeaker({
    ...state,
    lastHeard,
    activeSpeaker,
    localAttendeeId,
  });
}

export function speakingReducer(
  state: SpeakingState,
  event: SpeakingEvent,
): SpeakingState {
  const clocked = { ...state, now: Math.max(state.now, event.now) };
  switch (event.type) {
    case "SIGNAL":
      return signal(clocked, event.attendeeId, event.level);
    case "TICK":
      return updateActiveSpeaker(clocked);
    case "ATTENDEES_CHANGED":
      return attendeesChanged(
        clocked,
        event.attendeeIds,
        event.localAttendeeId,
      );
  }
}

/**
 * When the provider should next re-evaluate without a new signal: the earliest
 * ring expiry, or the moment the current active speaker counts as quiet while
 * someone else is already talking. Null when nothing is pending.
 */
export function nextDeadline(state: SpeakingState): number | null {
  const speakers = speakingIds(state);
  if (speakers.length === 0) return null;
  const deadlines = speakers.map((id) => heardAt(state, id) + SPEAKING_HOLD_MS);
  const current = state.activeSpeaker;
  if (current !== null && speakers.some((id) => id !== current)) {
    const quietAt = heardAt(state, current) + SPOTLIGHT_SWITCH_QUIET_MS;
    if (quietAt > state.now) deadlines.push(quietAt);
  }
  return Math.min(...deadlines);
}
