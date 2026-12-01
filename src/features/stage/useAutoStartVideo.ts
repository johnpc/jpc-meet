import { useEffect, useRef } from "react";
import { useConnectionStatus, useLocalVideo } from "@meeting-sdk";

/** Turn the camera on once per connection, right after media is up. */
export function useAutoStartVideo(): void {
  const status = useConnectionStatus();
  const { isVideoEnabled, toggleVideo } = useLocalVideo();
  const started = useRef(false);

  useEffect(() => {
    if (status !== "connected") {
      if (status !== "reconnecting") started.current = false;
      return;
    }
    if (started.current || isVideoEnabled) return;
    started.current = true;
    void toggleVideo();
  }, [status, isVideoEnabled, toggleVideo]);
}
