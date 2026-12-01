import { describe, it, expect } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { ThemeProvider } from "styled-components";
import { lightTheme } from "amazon-chime-sdk-component-library-react";
import {
  AudioInputControl,
  AudioOutputControl,
  ContentShare,
  LocalVideo,
  MicrophoneActivity,
  RemoteVideo,
  VideoInputControl,
} from "./components";
import { FakeMeetingProvider, fakeStore } from "./context";
import { LOCAL_ATTENDEE_ID } from "./store";

function renderFake(ui: ReactElement): ReturnType<typeof render> {
  return render(
    <ThemeProvider theme={lightTheme}>
      <FakeMeetingProvider>{ui}</FakeMeetingProvider>
    </ThemeProvider>,
  );
}

describe("LocalVideo", () => {
  it("draws a camera stand-in labelled with the local name", () => {
    fakeStore.connect("m", "Alice");
    renderFake(<LocalVideo />);
    const canvas = screen.getByTestId("fake-video");
    expect(canvas).toHaveAttribute("data-kind", "camera");
    expect(canvas).toHaveAttribute("aria-label", "Alice video");
  });
});

describe("RemoteVideo", () => {
  it("renders nothing for an unknown tile", () => {
    const { container } = renderFake(<RemoteVideo tileId={99} />);
    expect(container.querySelector("canvas")).toBeNull();
  });

  it("labels the tile with the attendee's name", () => {
    fakeStore.addAttendee("Ada", true);
    renderFake(<RemoteVideo tileId={1} />);
    expect(screen.getByTestId("fake-video")).toHaveAttribute("aria-label", "Ada video");
  });

  it("falls back to Guest when the tile's attendee is not in the roster", () => {
    fakeStore.setAttendeeVideo("ghost", true);
    renderFake(<RemoteVideo tileId={1} />);
    expect(screen.getByTestId("fake-video")).toHaveAttribute("aria-label", "Guest video");
  });
});

describe("ContentShare", () => {
  it("renders nothing when nobody is sharing", () => {
    const { container } = renderFake(<ContentShare />);
    expect(container.querySelector("canvas")).toBeNull();
  });

  it("renders the shared-screen stand-in, reflecting pause", () => {
    const ada = fakeStore.addAttendee("Ada");
    fakeStore.startRemoteShare(ada);
    renderFake(<ContentShare />);
    const canvas = screen.getByTestId("fake-video");
    expect(canvas).toHaveAttribute("data-kind", "content");
    expect(canvas).toHaveAttribute("aria-label", "Shared screen shared screen");
  });
});

describe("control buttons", () => {
  it("AudioInputControl mutes and unmutes the local microphone", () => {
    renderFake(<AudioInputControl />);
    fireEvent.click(screen.getByRole("button", { name: /Mute/ }));
    expect(fakeStore.getSnapshot().localMuted).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: /Unmute/ }));
    expect(fakeStore.getSnapshot().localMuted).toBe(false);
  });

  it("VideoInputControl toggles the local camera", () => {
    renderFake(<VideoInputControl />);
    fireEvent.click(screen.getByRole("button", { name: /Video/ }));
    expect(fakeStore.getSnapshot().localVideoEnabled).toBe(true);
  });

  it("AudioOutputControl toggles the speaker", () => {
    renderFake(<AudioOutputControl />);
    fireEvent.click(screen.getByRole("button", { name: /Speaker/ }));
    expect(fakeStore.getSnapshot().audioOn).toBe(false);
  });
});

describe("MicrophoneActivity", () => {
  it("renders a microphone indicator that follows the attendee's mute state", () => {
    fakeStore.connect("m", "Me");
    fakeStore.markConnected();
    renderFake(<MicrophoneActivity attendeeId={LOCAL_ATTENDEE_ID} />);
    const before = screen.getByTestId("fake-mic").innerHTML;
    act(() => fakeStore.toggleLocalMute());
    expect(screen.getByTestId("fake-mic").innerHTML).not.toBe(before);
  });
});
