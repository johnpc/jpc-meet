import type { MeetingSdk } from "../contract";
import { createFakeBackend } from "./backend";
import { FakeMeetingProvider, fakeStore, getFakeScenario } from "./context";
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
  useSpeaking,
  useTranscription,
} from "./hooks";

export const isFake = true;
export const MeetingProvider = FakeMeetingProvider;
export const backend = createFakeBackend(getFakeScenario, fakeStore);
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
  useSpeaking,
  useTranscription,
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
