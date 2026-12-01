import { useEffect, useMemo } from "react";
import { useContentShare, useMeetingSession, useRemoteVideoTiles, useRoster } from "@meeting-sdk";
import { useAttendeeNamesContext } from "../../context/AttendeeNamesContext";
import { useLayoutContext } from "../layout/LayoutContext";
import { buildStageTiles, orderTiles, type StageTile } from "./stageTiles";

/** Tiles in the user's arranged order, kept in sync with the layout machine. */
export function useStageTiles(localName: string): StageTile[] {
  const { localAttendeeId } = useMeetingSession();
  const roster = useRoster();
  const { tiles: tileIds, tileIdToAttendeeId } = useRemoteVideoTiles();
  const share = useContentShare();
  const { getAttendeeName } = useAttendeeNamesContext();
  const { layout, dispatch } = useLayoutContext();

  const stageTiles = useMemo(() => {
    const attendeeIdToTileId: Record<string, number> = {};
    for (const id of tileIds) {
      const attendee = tileIdToAttendeeId[String(id)];
      if (attendee) attendeeIdToTileId[attendee] = id;
    }
    return buildStageTiles({
      localAttendeeId,
      localName,
      remoteAttendeeIds: Object.keys(roster),
      attendeeIdToTileId,
      nameOf: getAttendeeName,
      contentTileId: share.tileId,
      sharingAttendeeId: share.sharingAttendeeId,
      contentPaused: share.paused,
    });
  }, [localAttendeeId, localName, roster, tileIds, tileIdToAttendeeId, getAttendeeName, share.tileId, share.sharingAttendeeId, share.paused]);

  const keys = stageTiles.map((t) => t.key).join("|");
  useEffect(() => {
    dispatch({ type: "TILES_CHANGED", keys: keys ? keys.split("|") : [] });
  }, [keys, dispatch]);

  return useMemo(() => orderTiles(stageTiles, layout.order), [stageTiles, layout.order]);
}
