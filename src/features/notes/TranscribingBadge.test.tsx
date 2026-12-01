import { describe, expect, it } from "vitest";
import { act, screen } from "@testing-library/react";
import {
  connectFakeMeeting,
  fakeStore,
  renderInMeetingSettled,
} from "../../test/meeting";
import { TranscribingBadge } from "./TranscribingBadge";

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
});
