import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { StrictMode, type ReactNode } from "react";
import { backend } from "@meeting-sdk";
import { MeetingProviders, fakeStore } from "../../test/meeting";
import {
  INVALID_PIN_MESSAGE,
  MAX_NAME_LENGTH,
  initialAttendeeName,
  joinsMuted,
  meetingPath,
  sanitizeName,
  useMeeting,
} from "./useMeeting";

type Hook = ReturnType<typeof renderHook<ReturnType<typeof useMeeting>, void>>;

function renderMeeting(): Hook {
  return renderHook(() => useMeeting(), { wrapper: MeetingProviders });
}

/** Lets the fake backend (120 ms) and fake media join (200 ms) finish. */
async function settleJoin(pending: Promise<void>): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(400);
    await pending;
  });
}

async function joinAndSettle(hook: Hook, pin: string): Promise<void> {
  let pending: Promise<void> = Promise.resolve();
  act(() => {
    pending = hook.result.current.joinMeeting(pin);
  });
  await settleJoin(pending);
}

describe("helpers", () => {
  it("sanitizeName strips the '#' separator used in external user ids", () => {
    expect(sanitizeName("Ada#1#2")).toBe("Ada12");
  });

  it("meetingPath maps a meeting id to its deep link and null to home", () => {
    expect(meetingPath("abc")).toBe("/abc");
    expect(meetingPath(null)).toBe("/");
  });

  it("meetingPath keeps the query string so reloads land in the same scenario", () => {
    expect(meetingPath("abc", "?fake=crowd")).toBe("/abc?fake=crowd");
    expect(meetingPath(null, "?fake=crowd")).toBe("/?fake=crowd");
    window.history.replaceState(null, "", "/?fake=solo");
    expect(meetingPath("abc")).toBe("/abc?fake=solo");
  });

  describe("initialAttendeeName", () => {
    const fallback = (): string => "Random Animal";

    it("uses the ?name= query parameter, URL-decoded and trimmed", () => {
      expect(initialAttendeeName("?name=3D%20Printer", fallback)).toBe("3D Printer");
      expect(initialAttendeeName("?fake=crowd&name=+Living+Room+TV+", fallback)).toBe("Living Room TV");
    });

    it("falls back to a generated name when the parameter is absent", () => {
      expect(initialAttendeeName("", fallback)).toBe("Random Animal");
      expect(initialAttendeeName("?fake=crowd", fallback)).toBe("Random Animal");
    });

    it("falls back when the parameter is empty or only whitespace", () => {
      expect(initialAttendeeName("?name=", fallback)).toBe("Random Animal");
      expect(initialAttendeeName("?name=%20%20", fallback)).toBe("Random Animal");
    });

    it("strips '#' like a manual rename and falls back if nothing is left", () => {
      expect(initialAttendeeName("?name=Ada%231%232", fallback)).toBe("Ada12");
      expect(initialAttendeeName("?name=%23%23", fallback)).toBe("Random Animal");
    });

    it(`caps the name at ${MAX_NAME_LENGTH} characters`, () => {
      const long = "x".repeat(MAX_NAME_LENGTH + 10);
      expect(initialAttendeeName(`?name=${long}`, fallback)).toBe("x".repeat(MAX_NAME_LENGTH));
      const padded = `${"y".repeat(MAX_NAME_LENGTH - 1)}%20z`;
      expect(initialAttendeeName(`?name=${padded}`, fallback)).toBe("y".repeat(MAX_NAME_LENGTH - 1));
    });

    it("reads window.location.search and generates a name by default", () => {
      window.history.replaceState(null, "", "/?name=Kiosk");
      expect(initialAttendeeName()).toBe("Kiosk");
      window.history.replaceState(null, "", "/");
      expect(initialAttendeeName()).toMatch(/^\w+ \w+$/);
    });
  });
});

describe("joinsMuted", () => {
  it("is on for ?muted=1 and ?muted=true", () => {
    expect(joinsMuted("?muted=1")).toBe(true);
    expect(joinsMuted("?muted=true")).toBe(true);
    expect(joinsMuted("?name=TV&muted=1&fake=crowd")).toBe(true);
  });

  it("accepts the join_muted alias", () => {
    expect(joinsMuted("?join_muted=1")).toBe(true);
    expect(joinsMuted("?join_muted=true")).toBe(true);
  });

  it("is off for ?muted=0, other values, a bare flag and when absent", () => {
    expect(joinsMuted("?muted=0")).toBe(false);
    expect(joinsMuted("?muted=false")).toBe(false);
    expect(joinsMuted("?muted=yes")).toBe(false);
    expect(joinsMuted("?muted")).toBe(false);
    expect(joinsMuted("")).toBe(false);
    expect(joinsMuted("?name=TV")).toBe(false);
  });

  it("lets an explicit ?muted= win over the alias", () => {
    expect(joinsMuted("?muted=0&join_muted=1")).toBe(false);
  });

  it("reads window.location.search by default", () => {
    window.history.replaceState(null, "", "/?muted=1");
    expect(joinsMuted()).toBe(true);
    window.history.replaceState(null, "", "/");
    expect(joinsMuted()).toBe(false);
  });
});

describe("useMeeting", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("starts idle with a generated attendee name and accepts a sanitized rename", () => {
    const hook = renderMeeting();
    expect(hook.result.current.session).toEqual({ phase: "idle", error: null });
    expect(hook.result.current.attendeeName).toMatch(/^\w+ \w+$/);
    act(() => hook.result.current.setAttendeeName("Ada#Lovelace"));
    expect(hook.result.current.attendeeName).toBe("AdaLovelace");
  });

  it("rejects an invalid PIN with a validation error and never contacts the backend", async () => {
    const hook = renderMeeting();
    const metadata = vi.spyOn(backend, "getMeetingMetadata");
    await act(() => hook.result.current.joinMeeting("bad pin!"));
    expect(hook.result.current.session).toEqual({ phase: "idle", error: INVALID_PIN_MESSAGE });
    expect(metadata).not.toHaveBeenCalled();
    expect(fakeStore.getSnapshot().connection).toBe("idle");
  });

  it("starts a new meeting, joins it under your name and rewrites the URL to the deep link", async () => {
    const hook = renderMeeting();
    act(() => hook.result.current.setAttendeeName("Ada"));
    let pending: Promise<void> = Promise.resolve();
    act(() => {
      pending = hook.result.current.startMeeting();
    });
    expect(hook.result.current.session).toMatchObject({ phase: "connecting", intent: "start" });
    await settleJoin(pending);
    const session = hook.result.current.session;
    expect(session).toMatchObject({ phase: "joined", reconnecting: false });
    if (session.phase !== "joined") throw new Error("expected joined");
    expect(session.meetingId).toMatch(/^[a-z0-9]{10}$/);
    expect(window.location.pathname).toBe(`/${session.meetingId}`);
    expect(fakeStore.getSnapshot()).toMatchObject({ connection: "connected", localName: "Ada", meetingId: `fake-meeting-${session.meetingId}` });
  });

  it("joins an existing meeting by PIN", async () => {
    const hook = renderMeeting();
    let pending: Promise<void> = Promise.resolve();
    act(() => {
      pending = hook.result.current.joinMeeting("abc123");
    });
    expect(hook.result.current.session).toEqual({ phase: "connecting", intent: "join", meetingId: "abc123" });
    await settleJoin(pending);
    expect(hook.result.current.session).toEqual({ phase: "joined", meetingId: "abc123", reconnecting: false });
    expect(window.location.pathname).toBe("/abc123");
  });

  it("auto-joins the meeting named in the URL path", async () => {
    window.history.replaceState(null, "", "/abc123");
    const hook = renderMeeting();
    expect(hook.result.current.session).toEqual({ phase: "connecting", intent: "auto", meetingId: "abc123" });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });
    expect(hook.result.current.session).toEqual({ phase: "joined", meetingId: "abc123", reconnecting: false });
  });

  it("auto-joins only once even when React replays effects under StrictMode", async () => {
    window.history.replaceState(null, "", "/abc123");
    const metadata = vi.spyOn(backend, "getMeetingMetadata");
    const strict = ({ children }: { children: ReactNode }): JSX.Element => (
      <StrictMode>
        <MeetingProviders>{children}</MeetingProviders>
      </StrictMode>
    );
    const hook = renderHook(() => useMeeting(), { wrapper: strict });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });
    expect(metadata).toHaveBeenCalledTimes(1);
    expect(hook.result.current.session).toEqual({ phase: "joined", meetingId: "abc123", reconnecting: false });
  });

  it("auto-joins the deep link under the ?name= display name and keeps the query in the URL", async () => {
    window.history.replaceState(null, "", "/abc123?name=3D%20Printer");
    const hook = renderMeeting();
    expect(hook.result.current.attendeeName).toBe("3D Printer");
    expect(hook.result.current.session).toEqual({ phase: "connecting", intent: "auto", meetingId: "abc123" });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });
    expect(hook.result.current.session).toEqual({ phase: "joined", meetingId: "abc123", reconnecting: false });
    expect(fakeStore.getSnapshot()).toMatchObject({ connection: "connected", localName: "3D Printer" });
    expect(window.location.pathname).toBe("/abc123");
    expect(window.location.search).toBe("?name=3D%20Printer");
  });

  it("auto-joins the deep link muted with ?muted=1 and keeps the query in the URL", async () => {
    window.history.replaceState(null, "", "/abc123?name=3D%20Printer&muted=1");
    const hook = renderMeeting();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });
    expect(hook.result.current.session).toEqual({ phase: "joined", meetingId: "abc123", reconnecting: false });
    expect(fakeStore.getSnapshot()).toMatchObject({ connection: "connected", localName: "3D Printer", localMuted: true });
    expect(window.location.search).toBe("?name=3D%20Printer&muted=1");
  });

  it("joins with the microphone on when ?muted= is absent", async () => {
    const hook = renderMeeting();
    await joinAndSettle(hook, "abc123");
    expect(fakeStore.getSnapshot()).toMatchObject({ connection: "connected", localMuted: false });
  });

  it("starts with the ?name= display name on the home page too", () => {
    window.history.replaceState(null, "", "/?name=Lobby%20TV");
    const hook = renderMeeting();
    expect(hook.result.current.attendeeName).toBe("Lobby TV");
    expect(hook.result.current.session.phase).toBe("idle");
  });

  it("does not auto-join from the home page", () => {
    const hook = renderMeeting();
    expect(hook.result.current.session.phase).toBe("idle");
    expect(fakeStore.getSnapshot().connection).toBe("idle");
  });

  it("surfaces the backend's error when the meeting cannot be found", async () => {
    window.history.replaceState(null, "", "/?fake=joinfail");
    const hook = renderMeeting();
    await joinAndSettle(hook, "missing");
    expect(hook.result.current.session).toEqual({ phase: "idle", error: "That meeting could not be found." });
    expect(window.location.pathname).toBe("/");
  });

  it("falls back to a generic message for non-Error failures", async () => {
    vi.spyOn(backend, "getMeetingMetadata").mockRejectedValueOnce("boom");
    const hook = renderMeeting();
    await joinAndSettle(hook, "abc123");
    expect(hook.result.current.session).toEqual({ phase: "idle", error: "Failed to join meeting." });
  });

  it("leaves the meeting, then goes home and resets to idle", async () => {
    const hook = renderMeeting();
    await joinAndSettle(hook, "abc123");
    await act(() => hook.result.current.leaveMeeting());
    expect(hook.result.current.session).toEqual({ phase: "left", meetingId: "abc123", reason: "left" });
    expect(fakeStore.getSnapshot().connection).toBe("left");
    act(() => hook.result.current.goHome());
    expect(hook.result.current.session).toEqual({ phase: "idle", error: null });
    expect(window.location.pathname).toBe("/");
  });

  it("can rejoin after leaving", async () => {
    const hook = renderMeeting();
    await joinAndSettle(hook, "abc123");
    await act(() => hook.result.current.leaveMeeting());
    await joinAndSettle(hook, "abc123");
    expect(hook.result.current.session).toMatchObject({ phase: "joined", meetingId: "abc123" });
  });

  describe("mirroring the SDK connection status", () => {
    it("tracks reconnecting and recovery", async () => {
      const hook = renderMeeting();
      await joinAndSettle(hook, "abc123");
      act(() => fakeStore.setConnection("reconnecting"));
      expect(hook.result.current.session).toMatchObject({ phase: "joined", reconnecting: true });
      act(() => fakeStore.setConnection("connected"));
      expect(hook.result.current.session).toMatchObject({ phase: "joined", reconnecting: false });
    });

    it("ignores transient statuses that are neither terminal nor reconnecting", async () => {
      const hook = renderMeeting();
      await joinAndSettle(hook, "abc123");
      act(() => fakeStore.setConnection("connecting"));
      expect(hook.result.current.session).toEqual({ phase: "joined", meetingId: "abc123", reconnecting: false });
    });

    it.each([
      ["ended", "ended"],
      ["failed", "failed"],
      ["joined-elsewhere", "joined-elsewhere"],
      ["left", "left"],
    ] as const)("moves to left with reason '%s' when the SDK reports %s", async (status, reason) => {
      const hook = renderMeeting();
      await joinAndSettle(hook, "abc123");
      act(() => fakeStore.setConnection(status));
      expect(hook.result.current.session).toEqual({ phase: "left", meetingId: "abc123", reason });
    });

    it("maps a host ending the meeting to the 'ended' screen", async () => {
      const hook = renderMeeting();
      await joinAndSettle(hook, "abc123");
      act(() => fakeStore.endMeeting());
      expect(hook.result.current.session).toEqual({ phase: "left", meetingId: "abc123", reason: "ended" });
    });

    it("does not react to SDK status while not joined", () => {
      const hook = renderMeeting();
      act(() => fakeStore.setConnection("ended"));
      expect(hook.result.current.session).toEqual({ phase: "idle", error: null });
    });
  });
});
