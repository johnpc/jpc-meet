import { useCallback, useMemo } from "react";
import { useAudioVideo } from "amazon-chime-sdk-component-library-react";
import type { SpeakingApi, SpeakingLevel } from "../contract";

/**
 * Chime reports `null` for any field that did not change since the last
 * update, so a volume-only update says nothing about mute and vice versa.
 * Returns null when the update carries nothing the UI cares about.
 */
export function toSpeakingLevel(
  volume: number | null,
  muted: boolean | null,
): SpeakingLevel | null {
  if (muted) return "muted";
  if (volume === null) return null;
  return volume > 0 ? "speaking" : "quiet";
}

export function useSpeaking(): SpeakingApi {
  const audioVideo = useAudioVideo();
  const subscribe = useCallback(
    (attendeeId: string, handler: (level: SpeakingLevel) => void) => {
      if (!audioVideo) return () => {};
      const cb = (
        _id: string,
        volume: number | null,
        muted: boolean | null,
      ): void => {
        const level = toSpeakingLevel(volume, muted);
        if (level) handler(level);
      };
      audioVideo.realtimeSubscribeToVolumeIndicator(attendeeId, cb);
      return () =>
        audioVideo.realtimeUnsubscribeFromVolumeIndicator(attendeeId, cb);
    },
    [audioVideo],
  );
  return useMemo(() => ({ subscribe }), [subscribe]);
}
