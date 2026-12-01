import {
  AudioInputControl,
  AudioOutputControl,
  ContentShare as ChimeContentShare,
  LocalVideo as ChimeLocalVideo,
  MicrophoneActivity as ChimeMicrophoneActivity,
  RemoteVideo as ChimeRemoteVideo,
  VideoInputControl,
  useAttendeeStatus as useChimeAttendeeStatus,
  useContentShareControls,
  useContentShareState,
  useLocalVideo as useChimeLocalVideo,
  useRemoteVideoTileState,
  useRosterState,
  useToggleLocalMute,
} from "amazon-chime-sdk-component-library-react";
import { useMemo } from "react";
import type {
  AttendeeStatus,
  ContentShareApi,
  LocalMuteApi,
  LocalVideoApi,
  MicrophoneActivityProps,
  RemoteVideoProps,
  RemoteVideoTiles,
  Roster,
} from "../contract";

export { AudioInputControl, AudioOutputControl, VideoInputControl };

export function LocalVideo(): JSX.Element {
  return <ChimeLocalVideo className="tile-video" />;
}

export function RemoteVideo({ tileId }: RemoteVideoProps): JSX.Element {
  return <ChimeRemoteVideo tileId={tileId} className="tile-video" />;
}

export function ContentShare(): JSX.Element {
  return <ChimeContentShare className="tile-video tile-video--contain" />;
}

export function MicrophoneActivity({
  attendeeId,
}: MicrophoneActivityProps): JSX.Element {
  return <ChimeMicrophoneActivity attendeeId={attendeeId} />;
}

export function useLocalVideo(): LocalVideoApi {
  const { isVideoEnabled, toggleVideo } = useChimeLocalVideo();
  return useMemo(
    () => ({ isVideoEnabled, toggleVideo }),
    [isVideoEnabled, toggleVideo],
  );
}

export function useLocalMute(): LocalMuteApi {
  return useToggleLocalMute();
}

export function useRemoteVideoTiles(): RemoteVideoTiles {
  const { tiles, tileIdToAttendeeId } = useRemoteVideoTileState();
  return useMemo(
    () => ({ tiles, tileIdToAttendeeId }),
    [tiles, tileIdToAttendeeId],
  );
}

export function useRoster(): Roster {
  return useRosterState().roster;
}

export function useAttendeeStatus(attendeeId: string): AttendeeStatus {
  const { muted, videoEnabled, sharingContent } =
    useChimeAttendeeStatus(attendeeId);
  return useMemo(
    () => ({ muted, videoEnabled, sharingContent }),
    [muted, videoEnabled, sharingContent],
  );
}

/** Chime suffixes content-share attendee ids with "#content"; the UI wants the person. */
export function baseAttendeeId(id: string | null): string | null {
  return id ? id.split("#")[0] : null;
}

export function useContentShare(): ContentShareApi {
  const state = useContentShareState();
  const { toggleContentShare, togglePauseContentShare } =
    useContentShareControls();
  return useMemo(
    () => ({
      tileId: state.tileId,
      paused: state.paused,
      isLocalUserSharing: state.isLocalUserSharing,
      isLocalShareLoading: state.isLocalShareLoading,
      sharingAttendeeId: baseAttendeeId(state.sharingAttendeeId),
      toggleContentShare: () => toggleContentShare(),
      togglePauseContentShare,
    }),
    [state, toggleContentShare, togglePauseContentShare],
  );
}
