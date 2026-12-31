import { useCallback, useMemo } from "react";
import type {
  AttendeeStatus,
  ConnectionStatus,
  ContentShareApi,
  DataMessagingApi,
  JoinOptions,
  LocalMuteApi,
  LocalVideoApi,
  MeetingFields,
  MeetingSessionApi,
  RemoteVideoTiles,
  Roster,
  SpeakingApi,
  SpeakingLevel,
  TranscriptionApi,
  TranscriptionEvent,
} from "../contract";
import { applyScenario } from "./scenario";
import { useFakeContext, useFakeState } from "./context";

export const FAKE_CONNECT_DELAY_MS = 200;

export function useMeetingSession(): MeetingSessionApi {
  const { store, scenario } = useFakeContext();
  const state = useFakeState();

  const join = useCallback(
    async (fields: MeetingFields, options?: JoinOptions) => {
      store.connect(fields.meetingId, fields.attendeeName);
      await new Promise((r) => setTimeout(r, FAKE_CONNECT_DELAY_MS));
      store.markConnected();
      applyScenario(store, scenario);
      if (options?.muted) store.setLocalMuted(true);
    },
    [store, scenario],
  );

  const leave = useCallback(async () => {
    store.leave();
  }, [store]);

  return useMemo(
    () => ({
      join,
      leave,
      meetingId: state.meetingId,
      localAttendeeId: state.meetingId ? state.localAttendeeId : null,
    }),
    [join, leave, state.meetingId, state.connection, state.localAttendeeId],
  );
}

export function useConnectionStatus(): ConnectionStatus {
  return useFakeState().connection;
}

export function useLocalVideo(): LocalVideoApi {
  const { store } = useFakeContext();
  const { localVideoEnabled } = useFakeState();
  const toggleVideo = useCallback(
    async () => store.toggleLocalVideo(),
    [store],
  );
  return useMemo(
    () => ({ isVideoEnabled: localVideoEnabled, toggleVideo }),
    [localVideoEnabled, toggleVideo],
  );
}

export function useLocalMute(): LocalMuteApi {
  const { store } = useFakeContext();
  const { localMuted } = useFakeState();
  const toggleMute = useCallback(() => store.toggleLocalMute(), [store]);
  return useMemo(
    () => ({ muted: localMuted, toggleMute }),
    [localMuted, toggleMute],
  );
}

export function useRemoteVideoTiles(): RemoteVideoTiles {
  const { tiles } = useFakeState();
  return useMemo(() => {
    const video = tiles.filter((t) => !t.isContent);
    return {
      tiles: video.map((t) => t.tileId),
      tileIdToAttendeeId: Object.fromEntries(
        video.map((t) => [String(t.tileId), t.attendeeId]),
      ),
    };
  }, [tiles]);
}

export function useRoster(): Roster {
  const { store } = useFakeContext();
  const state = useFakeState();
  return useMemo(() => store.roster(), [store, state]);
}

const OFFLINE: AttendeeStatus = {
  muted: false,
  videoEnabled: false,
  sharingContent: false,
};

export function useAttendeeStatus(attendeeId: string): AttendeeStatus {
  const state = useFakeState();
  return useMemo(() => {
    if (attendeeId === state.localAttendeeId) {
      return {
        muted: state.localMuted,
        videoEnabled: state.localVideoEnabled,
        sharingContent: state.contentShare?.attendeeId === attendeeId,
      };
    }
    return state.attendees.find((a) => a.id === attendeeId)?.status ?? OFFLINE;
  }, [attendeeId, state]);
}

export function useContentShare(): ContentShareApi {
  const { store } = useFakeContext();
  const state = useFakeState();
  const toggleContentShare = useCallback(
    () => store.toggleLocalShare(),
    [store],
  );
  const togglePauseContentShare = useCallback(
    () => store.togglePauseLocalShare(),
    [store],
  );
  return useMemo(() => {
    const share = state.contentShare;
    const isLocal = share?.attendeeId === state.localAttendeeId;
    return {
      tileId: share?.tileId ?? null,
      paused: share?.paused ?? false,
      isLocalUserSharing: isLocal,
      isLocalShareLoading: state.localShareLoading,
      sharingAttendeeId: share?.attendeeId ?? null,
      toggleContentShare,
      togglePauseContentShare,
    };
  }, [state, toggleContentShare, togglePauseContentShare]);
}

export function useDataMessaging(): DataMessagingApi {
  const { store } = useFakeContext();
  const { connection } = useFakeState();
  const ready = connection === "connected" || connection === "reconnecting";
  const send = useCallback(
    (topic: string, text: string) => store.send(topic, text),
    [store],
  );
  const subscribe = useCallback(
    (topic: string, handler: (text: string) => void) =>
      store.subscribeTopic(topic, handler),
    [store],
  );
  return useMemo(() => ({ ready, send, subscribe }), [ready, send, subscribe]);
}

export function useTranscription(): TranscriptionApi {
  const { store } = useFakeContext();
  const subscribe = useCallback(
    (handler: (event: TranscriptionEvent) => void) =>
      store.subscribeTranscription(handler),
    [store],
  );
  return useMemo(() => ({ subscribe }), [subscribe]);
}

export function useSpeaking(): SpeakingApi {
  const { store } = useFakeContext();
  const subscribe = useCallback(
    (attendeeId: string, handler: (level: SpeakingLevel) => void) =>
      store.subscribeSpeaking(attendeeId, handler),
    [store],
  );
  return useMemo(() => ({ subscribe }), [subscribe]);
}
