import type { MeetingSdk } from "../contract";
import { createFakeBackend } from "./backend";
import { FakeMeetingProvider } from "./context";
import {
  AudioInputControl,
  AudioOutputControl,
  ContentShare,
  LocalVideo,
  MicrophoneActivity,
  RemoteVideo,
  VideoInputControl,
} from "./components";
import {
  useAttendeeStatus,
  useConnectionStatus,
  useContentShare,
  useDataMessaging,
  useLocalMute,
  useLocalVideo,
  useMeetingSession,
  useRemoteVideoTiles,
  useRoster,
} from "./hooks";
import { parseScenario } from "./scenario";

export const isFake = true;
export const MeetingProvider = FakeMeetingProvider;
export const backend = createFakeBackend(() => parseScenario(window.location.search));
export function configure(): void {}

export {
  AudioInputControl,
  AudioOutputControl,
  ContentShare,
  LocalVideo,
  MicrophoneActivity,
  RemoteVideo,
  VideoInputControl,
  useAttendeeStatus,
  useConnectionStatus,
  useContentShare,
  useDataMessaging,
  useLocalMute,
  useLocalVideo,
  useMeetingSession,
  useRemoteVideoTiles,
  useRoster,
};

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
  backend,
  LocalVideo,
  RemoteVideo,
  ContentShare,
  AudioInputControl,
  VideoInputControl,
  AudioOutputControl,
  MicrophoneActivity,
};
