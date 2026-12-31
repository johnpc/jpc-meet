import { describe, expect, it } from "vitest";
import type { SpeakingLevel } from "../../sdk/contract";
import {
  SPEAKING_HOLD_MS,
  SPOTLIGHT_SWITCH_QUIET_MS,
  initialSpeakingState,
  isSpeaking,
  nextDeadline,
  speakingIds,
  speakingReducer,
  type SpeakingState,
} from "./speakingMachine";

const L = "attendee-local";
const A = "attendee-1";
const B = "attendee-2";

function seeded(ids: string[] = [L, A, B], now = 0): SpeakingState {
  return speakingReducer(initialSpeakingState, {
    type: "ATTENDEES_CHANGED",
    attendeeIds: ids,
    localAttendeeId: L,
    now,
  });
}

function signal(
  state: SpeakingState,
  attendeeId: string,
  now: number,
  level: SpeakingLevel = "speaking",
): SpeakingState {
  return speakingReducer(state, { type: "SIGNAL", attendeeId, level, now });
}

function tick(state: SpeakingState, now: number): SpeakingState {
  return speakingReducer(state, { type: "TICK", now });
}

describe("speakingReducer — smoothing", () => {
  it("lights an attendee up on a speaking signal and holds for SPEAKING_HOLD_MS", () => {
    const s = signal(seeded(), A, 1000);
    expect(isSpeaking(s, A)).toBe(true);
    expect(isSpeaking(tick(s, 1000 + SPEAKING_HOLD_MS - 1), A)).toBe(true);
    expect(isSpeaking(tick(s, 1000 + SPEAKING_HOLD_MS), A)).toBe(false);
  });

  it("ignores the flickering quiet signals between words", () => {
    const s = signal(signal(seeded(), A, 1000), A, 1200, "quiet");
    expect(isSpeaking(s, A)).toBe(true);
    expect(s.lastHeard[A]).toBe(1000);
  });

  it("goes dark at once when the attendee mutes", () => {
    const s = signal(signal(seeded(), A, 1000), A, 1100, "muted");
    expect(isSpeaking(s, A)).toBe(false);
    expect(s.lastHeard).not.toHaveProperty(A);
  });

  it("lists current speakers most recent first and never a null id", () => {
    const s = signal(signal(seeded(), A, 1000), B, 1200);
    expect(speakingIds(s)).toEqual([B, A]);
    expect(isSpeaking(s, null)).toBe(false);
    expect(isSpeaking(s, "nobody")).toBe(false);
  });

  it("never lets the clock run backwards", () => {
    const s = tick(signal(seeded(), A, 1000), 500);
    expect(s.now).toBe(1000);
  });
});

describe("speakingReducer — active speaker", () => {
  it("the first person to talk becomes the active speaker immediately", () => {
    expect(signal(seeded(), A, 1000).activeSpeaker).toBe(A);
  });

  it("does not ping-pong: a new speaker waits until the current one has been quiet for SPOTLIGHT_SWITCH_QUIET_MS", () => {
    const a = signal(seeded(), A, 1000);
    const b = signal(a, B, 1500);
    expect(b.activeSpeaker).toBe(A);
    expect(tick(b, 1000 + SPOTLIGHT_SWITCH_QUIET_MS - 1).activeSpeaker).toBe(A);
    expect(tick(b, 1000 + SPOTLIGHT_SWITCH_QUIET_MS).activeSpeaker).toBe(B);
  });

  it("switches at once when the current speaker has already been quiet long enough", () => {
    const a = signal(seeded(), A, 1000);
    expect(signal(a, B, 2100).activeSpeaker).toBe(B);
  });

  it("keeps the current speaker while they keep talking even if someone else chimes in", () => {
    let s = signal(seeded(), A, 1000);
    s = signal(s, B, 1400);
    s = signal(s, A, 1800);
    s = signal(s, B, 2200);
    expect(tick(s, 2700).activeSpeaker).toBe(A);
    expect(tick(s, 2800).activeSpeaker).toBe(B);
  });

  it("stays on the last speaker when everyone goes quiet", () => {
    const s = tick(signal(seeded(), A, 1000), 60_000);
    expect(s.activeSpeaker).toBe(A);
    expect(speakingIds(s)).toEqual([]);
  });

  it("prefers remote speakers: a remote displaces the local speaker at once", () => {
    const local = signal(seeded(), L, 1000);
    expect(local.activeSpeaker).toBe(L);
    const remote = signal(local, A, 1200);
    expect(remote.activeSpeaker).toBe(A);
    const bothTalking = signal(signal(remote, L, 1300), L, 1400);
    expect(bothTalking.activeSpeaker).toBe(A);
  });

  it("falls back to the local speaker once every remote has gone quiet", () => {
    let s = signal(seeded(), A, 1200);
    s = signal(s, L, 1400);
    s = signal(s, L, 2600);
    expect(tick(s, 2800).activeSpeaker).toBe(L);
  });

  it("forgets attendees who left and hands the spotlight to whoever is still talking", () => {
    const s = signal(signal(seeded(), A, 1000), B, 1200);
    expect(s.activeSpeaker).toBe(A);
    const left = speakingReducer(s, {
      type: "ATTENDEES_CHANGED",
      attendeeIds: [L, B],
      localAttendeeId: L,
      now: 1300,
    });
    expect(left.lastHeard).toEqual({ [B]: 1200 });
    expect(left.activeSpeaker).toBe(B);
    const alone = speakingReducer(left, {
      type: "ATTENDEES_CHANGED",
      attendeeIds: [L],
      localAttendeeId: L,
      now: 1400,
    });
    expect(alone.activeSpeaker).toBeNull();
  });

  it("does nothing on a tick when nobody has spoken", () => {
    const s = tick(seeded(), 5000);
    expect(s.activeSpeaker).toBeNull();
    expect(s.now).toBe(5000);
  });
});

describe("nextDeadline", () => {
  it("is null when nobody is lit up", () => {
    expect(nextDeadline(seeded())).toBeNull();
    expect(nextDeadline(tick(signal(seeded(), A, 1000), 9000))).toBeNull();
  });

  it("is the ring expiry when one person talks", () => {
    expect(nextDeadline(signal(seeded(), A, 1000))).toBe(
      1000 + SPEAKING_HOLD_MS,
    );
  });

  it("is the hysteresis moment when someone else is waiting to take over", () => {
    const s = signal(signal(seeded(), A, 1000), B, 1500);
    expect(nextDeadline(s)).toBe(1000 + SPOTLIGHT_SWITCH_QUIET_MS);
  });

  it("skips an already elapsed hysteresis deadline (local speaker cannot take over)", () => {
    const s = tick(signal(signal(seeded(), A, 1000), L, 1500), 2100);
    expect(s.activeSpeaker).toBe(A);
    expect(nextDeadline(s)).toBe(1000 + SPEAKING_HOLD_MS);
  });
});
