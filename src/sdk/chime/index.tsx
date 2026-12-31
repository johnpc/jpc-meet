import type { ReactNode } from "react";
import {
  MeetingProvider as ChimeMeetingProvider,
  FeaturedVideoTileProvider,
} from "amazon-chime-sdk-component-library-react";
import type { MeetingSdk } from "../contract";
import { backend } from "./backend";
import { configure } from "./configure";
import { useDataMessaging } from "./dataMessaging";
import {
  AudioInputControl,
  AudioOutputControl,
  ContentShare,
  LocalVideo,
  MicrophoneActivity,
  RemoteVideo,
  VideoInputControl,
  useAttendeeStatus,
  useContentShare,
  useLocalMute,
  useLocalVideo,
  useRemoteVideoTiles,
  useRoster,
} from "./media";
import { useMeetingSession } from "./session";
import { useConnectionStatus } from "./status";
import { useSpeaking } from "./speaking";
import { useTranscription } from "./transcription";

export function MeetingProvider({
  children,
}: {
  children: ReactNode;
}): JSX.Element {
  return (
    <ChimeMeetingProvider>
      <FeaturedVideoTileProvider>{children}</FeaturedVideoTileProvider>
    </ChimeMeetingProvider>
  );
}

export const isFake = false;

export {
  AudioInputControl,
  AudioOutputControl,
  ContentShare,
  LocalVideo,
  MicrophoneActivity,
  RemoteVideo,
  VideoInputControl,
  backend,
  configure,
  useAttendeeStatus,
  useConnectionStatus,
  useContentShare,
  useDataMessaging,
  useLocalMute,
  useLocalVideo,
  useMeetingSession,
  useRemoteVideoTiles,
  useRoster,
  useSpeaking,
  useTranscription,
};

/** Compile-time proof that this module satisfies the shared contract. */
export const sdk: MeetingSdk = {
  configure,
  isFake,
  MeetingProvider,
  useMeetingSession,
  useConnectionStatus,
  useLocalVideo,
  useLocalMute,
  useRemoteVideoTiles,
  useRoster,
  useAttendeeStatus,
  useContentShare,
  useDataMessaging,
  useTranscription,
  useSpeaking,
  backend,
  LocalVideo,
  RemoteVideo,
  ContentShare,
  AudioInputControl,
  VideoInputControl,
  AudioOutputControl,
  MicrophoneActivity,
};
