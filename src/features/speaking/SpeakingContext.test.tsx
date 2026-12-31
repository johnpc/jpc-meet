import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { MeetingProvider } from "@meeting-sdk";
import { connectFakeMeeting, fakeStore } from "../../test/meeting";
import { LOCAL_ATTENDEE_ID } from "../../sdk/fake/store";
import { SpeakingProvider, useSpeakingContext } from "./SpeakingContext";
import { SPEAKING_HOLD_MS, SPOTLIGHT_SWITCH_QUIET_MS } from "./speakingMachine";

interface Snapshot {
  speakers: string[];
  active: string | null;
  local: boolean;
}

function Probe(): JSX.Element {
  const s = useSpeakingContext();
  return (
    <pre data-testid="probe">
      {JSON.stringify({
        speakers: s.speakers,
        active: s.activeSpeaker,
        local: s.isSpeaking(LOCAL_ATTENDEE_ID),
      })}
    </pre>
  );
}

function read(): Snapshot {
  return JSON.parse(
    screen.getByTestId("probe").textContent ?? "{}",
  ) as Snapshot;
}

function renderProbe(): void {
  render(
    <MeetingProvider>
      <SpeakingProvider>
        <Probe />
      </SpeakingProvider>
    </MeetingProvider>,
  );
}

describe("SpeakingProvider", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("starts with nobody speaking", () => {
    connectFakeMeeting({ remotes: [{ name: "Ada" }] });
    renderProbe();
    expect(read()).toEqual({ speakers: [], active: null, local: false });
  });

  it("lights up on a signal, including your own tile, and dims after the hold", () => {
    const [ada] = connectFakeMeeting({ remotes: [{ name: "Ada" }] });
    renderProbe();
    act(() => fakeStore.setSpeaking(ada, true));
    act(() => vi.advanceTimersByTime(10));
    act(() => fakeStore.setSpeaking(LOCAL_ATTENDEE_ID, true));
    expect(read()).toEqual({
      speakers: [LOCAL_ATTENDEE_ID, ada],
      active: ada,
      local: true,
    });

    // The hysteresis tick fires first; React flushes it when act() closes, which
    // schedules the ring-expiry tick (a browser runs that 1 ms later).
    act(() => vi.advanceTimersByTime(SPEAKING_HOLD_MS + 5));
    act(() => vi.advanceTimersByTime(5));
    expect(read()).toEqual({ speakers: [], active: ada, local: false });
  });

  it("a muted attendee goes dark immediately and never lights up again while muted", () => {
    const [ada] = connectFakeMeeting({ remotes: [{ name: "Ada" }] });
    renderProbe();
    act(() => fakeStore.setSpeaking(ada, true));
    expect(read().speakers).toEqual([ada]);
    act(() => fakeStore.setAttendeeMuted(ada, true));
    expect(read().speakers).toEqual([]);
    act(() => fakeStore.setSpeaking(ada, true));
    expect(read().speakers).toEqual([]);
  });

  it("moves the active speaker only after the hysteresis timer fires", () => {
    const [ada, grace] = connectFakeMeeting({
      remotes: [{ name: "Ada" }, { name: "Grace" }],
    });
    renderProbe();
    act(() => fakeStore.setSpeaking(ada, true));
    act(() => vi.advanceTimersByTime(10));
    act(() => fakeStore.setSpeaking(grace, true));
    expect(read().active).toBe(ada);
    act(() => vi.advanceTimersByTime(SPOTLIGHT_SWITCH_QUIET_MS + 5));
    expect(read().active).toBe(grace);
  });

  it("stops listening to attendees who left and drops them as active speaker", () => {
    const [ada, grace] = connectFakeMeeting({
      remotes: [{ name: "Ada" }, { name: "Grace" }],
    });
    renderProbe();
    act(() => fakeStore.setSpeaking(ada, true));
    act(() => fakeStore.removeAttendee(ada));
    expect(read()).toEqual({ speakers: [], active: null, local: false });
    act(() => fakeStore.setSpeaking(ada, true));
    expect(read().speakers).toEqual([]);
    act(() => fakeStore.setSpeaking(grace, true));
    expect(read().active).toBe(grace);
  });

  it("clears pending timers on unmount", () => {
    const [ada] = connectFakeMeeting({ remotes: [{ name: "Ada" }] });
    const { unmount } = render(
      <MeetingProvider>
        <SpeakingProvider>
          <Probe />
        </SpeakingProvider>
      </MeetingProvider>,
    );
    act(() => fakeStore.setSpeaking(ada, true));
    expect(vi.getTimerCount()).toBeGreaterThan(0);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("useSpeakingContext", () => {
  it("throws outside the provider", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<Probe />)).toThrow(/within SpeakingProvider/);
    vi.restoreAllMocks();
  });
});
