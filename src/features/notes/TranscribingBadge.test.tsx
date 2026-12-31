import { describe, expect, it } from "vitest";
import { act, fireEvent, screen } from "@testing-library/react";
import { installMemoryLocalStorage } from "../../test/storage";
import { CAPTIONS_VISIBLE_KEY } from "./captionsStorage";
import {
  connectFakeMeeting,
  fakeStore,
  renderInMeetingSettled,
} from "../../test/meeting";
import { TranscribingBadge } from "./TranscribingBadge";

const storage = installMemoryLocalStorage();

describe("TranscribingBadge", () => {
  it("renders nothing while the meeting is not being transcribed", async () => {
    connectFakeMeeting();
    await renderInMeetingSettled(<TranscribingBadge />);
    expect(screen.queryByTestId("transcribing-badge")).not.toBeInTheDocument();
  });

  it("tells everyone when live transcription is on, even if someone else turned it on", async () => {
    connectFakeMeeting();
    await renderInMeetingSettled(<TranscribingBadge />);
    act(() => fakeStore.setTranscribing(true));
    expect(screen.getByRole("status")).toHaveTextContent(
      "Live transcription on",
    );
    act(() => fakeStore.setTranscribing(false));
    expect(screen.queryByTestId("transcribing-badge")).not.toBeInTheDocument();
  });

  it("offers Show captions by default and remembers the choice", async () => {
    connectFakeMeeting();
    await renderInMeetingSettled(<TranscribingBadge />);
    act(() => fakeStore.setTranscribing(true));
    const button = screen.getByTestId("captions-visibility");
    expect(button).toHaveTextContent("Show captions");
    expect(button).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(button);
    expect(button).toHaveTextContent("Hide captions");
    expect(button).toHaveAttribute("aria-pressed", "true");
    expect(storage.current.getItem(CAPTIONS_VISIBLE_KEY)).toBe("1");
  });

  it("starts with captions shown when this device chose that before", async () => {
    storage.current.setItem(CAPTIONS_VISIBLE_KEY, "1");
    connectFakeMeeting();
    await renderInMeetingSettled(<TranscribingBadge />);
    act(() => fakeStore.setTranscribing(true));
    expect(screen.getByTestId("captions-visibility")).toHaveTextContent("Hide captions");
  });
});
