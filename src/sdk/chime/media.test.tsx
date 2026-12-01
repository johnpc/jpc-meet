import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, renderHook, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import {
  AudioInputControl,
  AudioOutputControl,
  ContentShare,
  LocalVideo,
  MicrophoneActivity,
  RemoteVideo,
  VideoInputControl,
  baseAttendeeId,
  useAttendeeStatus,
  useContentShare,
  useLocalMute,
  useLocalVideo,
  useRemoteVideoTiles,
  useRoster,
} from "./media";

/** Controlled return values for every Chime hook the adapters wrap. */
const chime = {
  localVideo: { isVideoEnabled: false, toggleVideo: vi.fn(async () => {}), extra: "ignored" },
  mute: { muted: false, toggleMute: vi.fn() },
  tiles: { tiles: [1, 2], tileIdToAttendeeId: { "1": "a", "2": "b" }, size: 2 },
  roster: { roster: { a: { chimeAttendeeId: "a", name: "Ada" } } },
  attendeeStatus: { muted: true, videoEnabled: false, sharingContent: true, signalStrength: 1 },
  shareState: {
    tileId: 7,
    paused: true,
    isLocalUserSharing: true,
    isLocalShareLoading: false,
    sharingAttendeeId: "me#content",
  },
  shareControls: { toggleContentShare: vi.fn(async () => {}), togglePauseContentShare: vi.fn() },
};

vi.mock("amazon-chime-sdk-component-library-react", () => {
  const stub =
    (name: string) =>
    (props: { className?: string; tileId?: number; attendeeId?: string; children?: ReactNode }): JSX.Element => (
      <div data-testid={name} className={props.className} data-tile-id={props.tileId} data-attendee-id={props.attendeeId} />
    );
  return {
    AudioInputControl: stub("chime-audio-input"),
    AudioOutputControl: stub("chime-audio-output"),
    VideoInputControl: stub("chime-video-input"),
    ContentShare: stub("chime-content-share"),
    LocalVideo: stub("chime-local-video"),
    RemoteVideo: stub("chime-remote-video"),
    MicrophoneActivity: stub("chime-mic-activity"),
    useLocalVideo: (): typeof chime.localVideo => chime.localVideo,
    useToggleLocalMute: (): typeof chime.mute => chime.mute,
    useRemoteVideoTileState: (): typeof chime.tiles => chime.tiles,
    useRosterState: (): typeof chime.roster => chime.roster,
    useAttendeeStatus: (): typeof chime.attendeeStatus => chime.attendeeStatus,
    useContentShareState: (): typeof chime.shareState => chime.shareState,
    useContentShareControls: (): typeof chime.shareControls => chime.shareControls,
  };
});

describe("chime media components", () => {
  it("re-exports the Chime control bar buttons untouched", () => {
    render(
      <>
        <AudioInputControl />
        <VideoInputControl />
        <AudioOutputControl />
      </>,
    );
    expect(screen.getByTestId("chime-audio-input")).toBeInTheDocument();
    expect(screen.getByTestId("chime-video-input")).toBeInTheDocument();
    expect(screen.getByTestId("chime-audio-output")).toBeInTheDocument();
  });

  it("LocalVideo and RemoteVideo fill their tile", () => {
    render(
      <>
        <LocalVideo />
        <RemoteVideo tileId={4} />
      </>,
    );
    expect(screen.getByTestId("chime-local-video")).toHaveClass("tile-video");
    const remote = screen.getByTestId("chime-remote-video");
    expect(remote).toHaveClass("tile-video");
    expect(remote).toHaveAttribute("data-tile-id", "4");
  });

  it("ContentShare letterboxes the shared screen", () => {
    render(<ContentShare />);
    expect(screen.getByTestId("chime-content-share")).toHaveClass("tile-video", "tile-video--contain");
  });

  it("MicrophoneActivity targets the given attendee", () => {
    render(<MicrophoneActivity attendeeId="a-1" />);
    expect(screen.getByTestId("chime-mic-activity")).toHaveAttribute("data-attendee-id", "a-1");
  });
});

describe("baseAttendeeId", () => {
  it("strips Chime's #content suffix so the UI sees the person", () => {
    expect(baseAttendeeId("abc#content")).toBe("abc");
  });

  it("passes plain ids through and keeps null as null", () => {
    expect(baseAttendeeId("abc")).toBe("abc");
    expect(baseAttendeeId(null)).toBeNull();
    expect(baseAttendeeId("")).toBeNull();
  });
});

describe("chime media hooks", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("useLocalVideo exposes only the enabled flag and toggle", () => {
    const { result } = renderHook(() => useLocalVideo());
    expect(result.current).toEqual({ isVideoEnabled: false, toggleVideo: chime.localVideo.toggleVideo });
  });

  it("useLocalMute passes Chime's mute api straight through", () => {
    const { result } = renderHook(() => useLocalMute());
    expect(result.current).toBe(chime.mute);
  });

  it("useRemoteVideoTiles keeps tiles and their attendee map", () => {
    const { result } = renderHook(() => useRemoteVideoTiles());
    expect(result.current).toEqual({ tiles: [1, 2], tileIdToAttendeeId: { "1": "a", "2": "b" } });
  });

  it("useRoster unwraps the roster", () => {
    const { result } = renderHook(() => useRoster());
    expect(result.current).toBe(chime.roster.roster);
  });

  it("useAttendeeStatus narrows to the three flags the UI needs", () => {
    const { result } = renderHook(() => useAttendeeStatus("a"));
    expect(result.current).toEqual({ muted: true, videoEnabled: false, sharingContent: true });
  });

  it("useContentShare merges share state with controls, normalises the sharer id and toggles without a source", async () => {
    const { result } = renderHook(() => useContentShare());
    expect(result.current).toMatchObject({
      tileId: 7,
      paused: true,
      isLocalUserSharing: true,
      isLocalShareLoading: false,
      sharingAttendeeId: "me",
      togglePauseContentShare: chime.shareControls.togglePauseContentShare,
    });
    await result.current.toggleContentShare();
    expect(chime.shareControls.toggleContentShare).toHaveBeenCalledWith();
  });
});
