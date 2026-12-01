import { useCallback, useMemo } from "react";
import { useAudioVideo } from "amazon-chime-sdk-component-library-react";
import type { DataMessage } from "amazon-chime-sdk-js";
import type { DataMessagingApi, DataMessageHandler } from "../contract";

/** Data messages live this long on the server for late joiners. */
export const MESSAGE_LIFETIME_MS = 300_000;

export function decodeDataMessage(message: DataMessage): string {
  return new TextDecoder().decode(message.data);
}

export function useDataMessaging(): DataMessagingApi {
  const audioVideo = useAudioVideo();

  const send = useCallback(
    (topic: string, text: string) => {
      audioVideo?.realtimeSendDataMessage(topic, text, MESSAGE_LIFETIME_MS);
    },
    [audioVideo],
  );

  const subscribe = useCallback(
    (topic: string, handler: DataMessageHandler) => {
      if (!audioVideo) return () => {};
      audioVideo.realtimeSubscribeToReceiveDataMessage(topic, (message) =>
        handler(decodeDataMessage(message)),
      );
      return () => audioVideo.realtimeUnsubscribeFromReceiveDataMessage(topic);
    },
    [audioVideo],
  );

  return useMemo(
    () => ({ ready: audioVideo !== null, send, subscribe }),
    [audioVideo, send, subscribe],
  );
}
