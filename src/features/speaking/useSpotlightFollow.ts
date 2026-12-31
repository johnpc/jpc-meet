import { useEffect } from "react";
import { useMeetingSession } from "@meeting-sdk";
import { useLayoutContext } from "../layout/LayoutContext";
import { LOCAL_KEY } from "../layout/layoutMachine";
import { attendeeKey } from "../stage/stageTiles";
import { useSpeakingContext } from "./SpeakingContext";

/** Layout tile key for an attendee id (the local attendee has its own key). */
export function speakerTileKey(
  attendeeId: string | null,
  localAttendeeId: string | null,
): string | null {
  if (attendeeId === null) return null;
  return attendeeId === localAttendeeId ? LOCAL_KEY : attendeeKey(attendeeId);
}

/**
 * Tells the layout machine who is talking. It only moves an automatic
 * spotlight (nothing pinned, nobody sharing); see layoutMachine SPEAKER_CHANGED.
 */
export function useSpotlightFollow(): void {
  const { activeSpeaker } = useSpeakingContext();
  const { localAttendeeId } = useMeetingSession();
  const { dispatch } = useLayoutContext();
  const key = speakerTileKey(activeSpeaker, localAttendeeId);
  useEffect(() => {
    dispatch({ type: "SPEAKER_CHANGED", key });
  }, [key, dispatch]);
}
