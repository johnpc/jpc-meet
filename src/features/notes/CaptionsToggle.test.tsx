import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, screen } from "@testing-library/react";
import {
  connectFakeMeeting,
  fakeStore,
  renderInMeetingSettled,
} from "../../test/meeting";
import { CaptionsToggle } from "./CaptionsToggle";

async function tick(ms: number): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

describe("CaptionsToggle", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("reads Off and explains that captions are meeting-wide", async () => {
    connectFakeMeeting();
    await renderInMeetingSettled(<CaptionsToggle />);
    const toggle = screen.getByRole("switch");
    expect(toggle).toHaveTextContent("Live captions & transcript: Off");
    expect(toggle).toHaveAttribute("aria-checked", "false");
    expect(toggle).not.toBeDisabled();
    expect(
      screen.getByText(/Everyone in the meeting sees captions/),
    ).toBeInTheDocument();
  });

  it("turns captions on and off for everyone, showing busy states in between", async () => {
    vi.useFakeTimers();
    connectFakeMeeting();
    await renderInMeetingSettled(<CaptionsToggle />);
    const toggle = screen.getByRole("switch");

    fireEvent.click(toggle);
    expect(toggle).toHaveTextContent("Starting…");
    expect(toggle).toBeDisabled();
    expect(toggle).toHaveAttribute("aria-busy", "true");
    await tick(100);
    expect(toggle).toHaveTextContent("Live captions & transcript: On");
    expect(toggle).toHaveAttribute("aria-checked", "true");
    expect(toggle).toHaveClass("switch--on");
    expect(fakeStore.getSnapshot().transcribing).toBe(true);

    fireEvent.click(toggle);
    expect(toggle).toHaveTextContent("Stopping…");
    expect(toggle).toHaveAttribute("aria-checked", "true");
    await tick(50);
    expect(toggle).toHaveTextContent("Live captions & transcript: Off");
    expect(fakeStore.getSnapshot().transcribing).toBe(false);
  });

  it("reflects captions switched on by another participant", async () => {
    connectFakeMeeting();
    await renderInMeetingSettled(<CaptionsToggle />);
    act(() => fakeStore.setTranscribing(true));
    expect(screen.getByRole("switch")).toHaveAttribute("aria-checked", "true");
  });

  it("shows the backend's error with a Dismiss link when captions cannot start", async () => {
    vi.useFakeTimers();
    window.history.replaceState(null, "", "/?fake=nocaptions");
    connectFakeMeeting();
    await renderInMeetingSettled(<CaptionsToggle />);
    fireEvent.click(screen.getByRole("switch"));
    await tick(100);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Live captions are not available right now.",
    );
    expect(screen.getByRole("switch")).toHaveTextContent(
      "Live captions & transcript: Off",
    );
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
