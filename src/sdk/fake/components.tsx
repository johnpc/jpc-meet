import {
  Camera,
  ControlBarButton,
  Microphone,
  Sound,
} from "amazon-chime-sdk-component-library-react";
import type { MicrophoneActivityProps, RemoteVideoProps } from "../contract";
import { useFakeContext, useFakeState } from "./context";
import { FakeVideo } from "./FakeVideo";
import { useAttendeeStatus, useLocalMute, useLocalVideo } from "./hooks";

export function LocalVideo(): JSX.Element {
  const { localName } = useFakeState();
  return <FakeVideo label={localName} seed="local" kind="camera" />;
}

export function RemoteVideo({ tileId }: RemoteVideoProps): JSX.Element | null {
  const { tiles, attendees } = useFakeState();
  const tile = tiles.find((t) => t.tileId === tileId);
  if (!tile) return null;
  const name = attendees.find((a) => a.id === tile.attendeeId)?.name ?? "Guest";
  return <FakeVideo label={name} seed={tile.attendeeId} kind="camera" />;
}

export function ContentShare(): JSX.Element | null {
  const { contentShare } = useFakeState();
  if (!contentShare) return null;
  return (
    <FakeVideo label="Shared screen" seed="content" kind="content" paused={contentShare.paused} />
  );
}

export function AudioInputControl(): JSX.Element {
  const { muted, toggleMute } = useLocalMute();
  return (
    <ControlBarButton
      icon={<Microphone muted={muted} />}
      onClick={toggleMute}
      label={muted ? "Unmute" : "Mute"}
    />
  );
}

export function VideoInputControl(): JSX.Element {
  const { isVideoEnabled, toggleVideo } = useLocalVideo();
  return (
    <ControlBarButton
      icon={<Camera disabled={!isVideoEnabled} />}
      onClick={() => void toggleVideo()}
      label="Video"
    />
  );
}

export function AudioOutputControl(): JSX.Element {
  const { store } = useFakeContext();
  const { audioOn } = useFakeState();
  return (
    <ControlBarButton
      icon={<Sound disabled={!audioOn} />}
      onClick={() => store.toggleAudio()}
      label="Speaker"
    />
  );
}

export function MicrophoneActivity({ attendeeId }: MicrophoneActivityProps): JSX.Element {
  const { muted } = useAttendeeStatus(attendeeId);
  return (
    <span data-testid="fake-mic" className="fake-mic">
      <Microphone muted={muted} />
    </span>
  );
}
