import type { ComponentType, ReactNode } from "react";

/**
 * App-shaped contract for everything the UI needs from a meeting backend.
 *
 * Two implementations satisfy it:
 *  - `src/sdk/chime`  — Amazon Chime SDK + Amplify (production)
 *  - `src/sdk/fake`   — deterministic in-browser fake (CI, unit tests, demos)
 *
 * The app imports `@meeting-sdk`; Vite picks the implementation
 * (see vite.config.ts). Keep this surface small and UI-oriented.
 */

/** Raw meeting + attendee fields returned by the backend join call. */
export type MeetingFields = Record<string, string>;

export type ConnectionStatus =
  | "idle"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "ended"
  | "left"
  | "failed"
  | "joined-elsewhere";

export interface RosterAttendee {
  chimeAttendeeId: string;
  externalUserId?: string;
  name?: string;
}

export type Roster = Record<string, RosterAttendee>;

export interface AttendeeStatus {
  muted: boolean;
  videoEnabled: boolean;
  sharingContent: boolean;
}

/** Per-join choices that are not part of the backend fields. */
export interface JoinOptions {
  /** Start with the microphone muted (e.g. `?muted=1` for a room already on a TV mic). */
  muted?: boolean;
}

export interface MeetingSessionApi {
  /** Connect media for a meeting described by `fields`. Resolves once joined. */
  join: (fields: MeetingFields, options?: JoinOptions) => Promise<void>;
  leave: () => Promise<void>;
  /** Backend meeting id (used for recording), null until joined. */
  meetingId: string | null;
  localAttendeeId: string | null;
}

export interface LocalVideoApi {
  isVideoEnabled: boolean;
  toggleVideo: () => Promise<void>;
}

export interface LocalMuteApi {
  muted: boolean;
  toggleMute: () => void;
}

export interface RemoteVideoTiles {
  tiles: number[];
  tileIdToAttendeeId: Record<string, string>;
}

export interface ContentShareApi {
  tileId: number | null;
  paused: boolean;
  isLocalUserSharing: boolean;
  isLocalShareLoading: boolean;
  sharingAttendeeId: string | null;
  /** Starts or stops the local screen share. Rejects on permission denial. */
  toggleContentShare: () => Promise<void>;
  togglePauseContentShare: () => void;
}

export type DataMessageHandler = (text: string) => void;

export interface DataMessagingApi {
  /** False until the media session is up; `send` is a no-op before then. */
  ready: boolean;
  send: (topic: string, text: string) => void;
  /** One subscriber per topic. Returns an unsubscribe function. */
  subscribe: (topic: string, handler: DataMessageHandler) => () => void;
}

/** One utterance (or a partial, still-changing one) from live transcription. */
export interface TranscriptSegment {
  /** Stable per utterance; partials and the final share the same id. */
  resultId: string;
  attendeeId: string | null;
  text: string;
  isPartial: boolean;
  startMs: number;
  endMs: number;
}

export type TranscriptionEvent =
  | { kind: "segment"; segment: TranscriptSegment }
  | { kind: "status"; on: boolean; message?: string };

export interface TranscriptionApi {
  /** Receive transcript segments and on/off status for the whole meeting. */
  subscribe: (handler: (event: TranscriptionEvent) => void) => () => void;
}

/**
 * Raw microphone activity for one attendee. "speaking" flickers several times
 * a second while someone talks (Chime volume updates), so the UI smooths it
 * (see src/features/speaking). "muted" means the ring must go dark at once.
 */
export type SpeakingLevel = "speaking" | "quiet" | "muted";

export interface SpeakingApi {
  /** Per-attendee activity, local attendee included. Returns an unsubscribe. */
  subscribe: (
    attendeeId: string,
    handler: (level: SpeakingLevel) => void,
  ) => () => void;
}

export interface MeetingBackend {
  /** Live captions for everyone in the meeting (Amazon Transcribe via Chime). */
  startTranscription: (meetingId: string) => Promise<void>;
  stopTranscription: (meetingId: string) => Promise<void>;
  /** Summarize a "Speaker: text" transcript; returns Markdown notes. */
  generateNotes: (
    meetingId: string,
    meetingName: string,
    transcript: string,
  ) => Promise<string>;
  /** Previously generated notes for this meeting, or null. */
  getNotes: (meetingId: string) => Promise<string | null>;
  getMeetingMetadata: (
    meetingName: string,
    attendeeName: string,
  ) => Promise<MeetingFields>;
  startRecording: (meetingId: string) => Promise<string>;
  stopRecording: (recordingId: string) => Promise<void>;
  getRecordingDownloadKey: (meetingId: string) => Promise<string | undefined>;
  getRecordingUrl: (key: string) => Promise<string>;
}

export interface RemoteVideoProps {
  tileId: number;
}

export interface MicrophoneActivityProps {
  attendeeId: string;
}

export interface MeetingSdk {
  /** Idempotent global configuration (e.g. Amplify.configure). */
  configure: () => void;
  /** True when this is the fake implementation (surfaces a UI badge). */
  isFake: boolean;
  MeetingProvider: ComponentType<{ children: ReactNode }>;
  useMeetingSession: () => MeetingSessionApi;
  useConnectionStatus: () => ConnectionStatus;
  useLocalVideo: () => LocalVideoApi;
  useLocalMute: () => LocalMuteApi;
  useRemoteVideoTiles: () => RemoteVideoTiles;
  useRoster: () => Roster;
  useAttendeeStatus: (attendeeId: string) => AttendeeStatus;
  useContentShare: () => ContentShareApi;
  useDataMessaging: () => DataMessagingApi;
  useTranscription: () => TranscriptionApi;
  useSpeaking: () => SpeakingApi;
  backend: MeetingBackend;
  LocalVideo: ComponentType;
  RemoteVideo: ComponentType<RemoteVideoProps>;
  ContentShare: ComponentType;
  AudioInputControl: ComponentType;
  VideoInputControl: ComponentType;
  AudioOutputControl: ComponentType;
  MicrophoneActivity: ComponentType<MicrophoneActivityProps>;
}
