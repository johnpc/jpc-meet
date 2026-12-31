import { describe, expect, it } from "vitest";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import {
  connectFakeMeeting,
  fakeStore,
  renderInMeetingSettled,
} from "../../test/meeting";
import { CaptionsBar } from "./CaptionsBar";
import { CaptionsToggle } from "./CaptionsToggle";
import { emitPartial, emitSegment } from "../../test/transcript";
import { TranscribingBadge } from "./TranscribingBadge";

/** Captions are opt-in per screen; every test below opts in via the badge. */
function Captions(): JSX.Element {
  return (
    <>
      <TranscribingBadge />
      <CaptionsBar />
    </>
  );
}

function showCaptions(): void {
  fireEvent.click(screen.getByTestId("captions-visibility"));
}

describe("CaptionsBar", () => {
  it("renders nothing while live captions are off", async () => {
    connectFakeMeeting();
    await renderInMeetingSettled(<CaptionsBar />);
    expect(screen.queryByTestId("captions-bar")).not.toBeInTheDocument();
  });

  it("stays hidden while transcribing until this screen shows captions", async () => {
    connectFakeMeeting();
    await renderInMeetingSettled(<Captions />);
    act(() => fakeStore.setTranscribing(true));
    expect(screen.queryByTestId("captions-bar")).not.toBeInTheDocument();
    showCaptions();
    expect(screen.getByTestId("captions-bar")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("captions-visibility"));
    expect(screen.queryByTestId("captions-bar")).not.toBeInTheDocument();
  });

  it("says it is listening until someone talks", async () => {
    connectFakeMeeting();
    await renderInMeetingSettled(<Captions />);
    act(() => fakeStore.setTranscribing(true));
    showCaptions();
    expect(
      screen.getByRole("log", { name: "Live captions" }),
    ).toHaveTextContent("Listening…");
  });

  it("shows the two most recent lines with speaker names, marking partials", async () => {
    const [ada] = connectFakeMeeting({ remotes: [{ name: "Ada Lovelace" }] });
    await renderInMeetingSettled(<Captions />);
    act(() => fakeStore.setTranscribing(true));
    showCaptions();
    act(() => {
      fakeStore.speak(ada, "first thing said");
      fakeStore.speak(fakeStore.getSnapshot().localAttendeeId, "second thing");
      fakeStore.speak(ada, "third and newest");
    });
    const lines = screen
      .getByTestId("captions-bar")
      .querySelectorAll(".caption-line");
    expect(Array.from(lines).map((l) => l.textContent)).toEqual([
      "You: second thing",
      "Ada Lovelace: third and newest",
    ]);
    expect(screen.queryByText("Listening…")).not.toBeInTheDocument();
    expect(document.querySelector(".caption-line--partial")).toBeNull();
  });

  it("styles a partial result until its final arrives", async () => {
    const [ada] = connectFakeMeeting({ remotes: [{ name: "Ada Lovelace" }] });
    await renderInMeetingSettled(<Captions />);
    act(() => fakeStore.setTranscribing(true));
    showCaptions();
    // `speak` emits partial + final back to back; emit a lone partial to see the in-between state.
    act(() => emitPartial(ada, "one two"));
    expect(document.querySelector(".caption-line--partial")).toHaveTextContent(
      "Ada Lovelace: one two",
    );
    act(() => emitSegment(ada, "one two three four", false));
    expect(document.querySelector(".caption-line--partial")).toBeNull();
    expect(screen.getByTestId("captions-bar")).toHaveTextContent(
      "Ada Lovelace: one two three four",
    );
    expect(
      screen.getByTestId("captions-bar").querySelectorAll(".caption-line"),
    ).toHaveLength(1);
  });

  it("stays visible while captions are being stopped, then disappears", async () => {
    connectFakeMeeting();
    await renderInMeetingSettled(
      <>
        <CaptionsToggle />
        <Captions />
      </>,
    );
    act(() => fakeStore.setTranscribing(true));
    showCaptions();
    const transcriptionSwitch = screen.getByTestId("captions-switch");
    fireEvent.click(transcriptionSwitch);
    expect(transcriptionSwitch).toHaveAttribute("aria-busy", "true");
    expect(screen.getByTestId("captions-bar")).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByTestId("captions-bar")).not.toBeInTheDocument(),
    );
  });
});
