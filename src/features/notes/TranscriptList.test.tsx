import { describe, expect, it } from "vitest";
import { act, screen } from "@testing-library/react";
import {
  connectFakeMeeting,
  fakeStore,
  renderInMeetingSettled,
} from "../../test/meeting";
import { emitPartial } from "../../test/transcript";
import { TranscriptList } from "./TranscriptList";

describe("TranscriptList", () => {
  it("prompts to turn on captions while off and empty", async () => {
    connectFakeMeeting();
    await renderInMeetingSettled(<TranscriptList />);
    expect(screen.getByTestId("transcript-empty")).toHaveTextContent(
      "Turn on live captions to build a transcript.",
    );
  });

  it("says it is listening while on and empty", async () => {
    connectFakeMeeting();
    await renderInMeetingSettled(<TranscriptList />);
    act(() => fakeStore.setTranscribing(true));
    expect(screen.getByTestId("transcript-empty")).toHaveTextContent(
      "Listening…",
    );
  });

  it("lists every line with its speaker, keeping the transcript after captions stop", async () => {
    const [ada] = connectFakeMeeting({ remotes: [{ name: "Ada Lovelace" }] });
    await renderInMeetingSettled(<TranscriptList />);
    act(() => fakeStore.setTranscribing(true));
    act(() => {
      fakeStore.speak(ada, "good morning everyone");
      fakeStore.speak(fakeStore.getSnapshot().localAttendeeId, "morning");
    });
    const items = screen.getAllByRole("listitem");
    expect(items.map((li) => li.textContent)).toEqual([
      "Ada Lovelacegood morning everyone",
      "Youmorning",
    ]);
    expect(document.querySelector(".transcript-line--partial")).toBeNull();
    act(() => fakeStore.setTranscribing(false));
    expect(
      screen.getByRole("list", { name: "Transcript" }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });

  it("marks a partial line until its final arrives", async () => {
    const [ada] = connectFakeMeeting({ remotes: [{ name: "Ada Lovelace" }] });
    await renderInMeetingSettled(<TranscriptList />);
    act(() => emitPartial(ada, "hold on"));
    expect(
      document.querySelector(".transcript-line--partial"),
    ).toHaveTextContent("hold on");
    act(() => emitPartial(null, "", "result-partial"));
    expect(screen.getByTestId("transcript-empty")).toBeInTheDocument();
  });
});
