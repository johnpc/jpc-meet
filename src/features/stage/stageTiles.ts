import { CONTENT_KEY, LOCAL_KEY } from "../layout/layoutMachine";

export type StageTileKind = "local" | "attendee" | "content";

export interface StageTile {
  key: string;
  kind: StageTileKind;
  name: string;
  attendeeId: string | null;
  /** Remote video tile id when the attendee's camera is on. */
  tileId: number | null;
  isSharing: boolean;
  /** Content tile only: the presenter paused the share. */
  paused: boolean;
}

export function attendeeKey(attendeeId: string): string {
  return `attendee:${attendeeId}`;
}

export interface BuildTilesInput {
  localAttendeeId: string | null;
  localName: string;
  remoteAttendeeIds: string[];
  attendeeIdToTileId: Record<string, number>;
  nameOf: (attendeeId: string) => string;
  contentTileId: number | null;
  sharingAttendeeId: string | null;
  contentPaused?: boolean;
}

/** Pure projection of SDK state into the tiles the stage renders. */
export function buildStageTiles(input: BuildTilesInput): StageTile[] {
  const tiles: StageTile[] = [];
  if (input.contentTileId !== null) {
    const sharer = input.sharingAttendeeId;
    const isLocal = sharer !== null && sharer === input.localAttendeeId;
    tiles.push({
      key: CONTENT_KEY,
      kind: "content",
      name: isLocal ? "Your screen" : `${sharer ? input.nameOf(sharer) : "Someone"}'s screen`,
      attendeeId: sharer,
      tileId: input.contentTileId,
      isSharing: true,
      paused: input.contentPaused ?? false,
    });
  }
  tiles.push({
    key: LOCAL_KEY,
    kind: "local",
    name: input.localName,
    attendeeId: input.localAttendeeId,
    tileId: null,
    isSharing: input.sharingAttendeeId !== null && input.sharingAttendeeId === input.localAttendeeId,
    paused: false,
  });
  for (const id of input.remoteAttendeeIds) {
    if (id === input.localAttendeeId) continue;
    tiles.push({
      key: attendeeKey(id),
      kind: "attendee",
      name: input.nameOf(id),
      attendeeId: id,
      tileId: input.attendeeIdToTileId[id] ?? null,
      isSharing: input.sharingAttendeeId === id,
      paused: false,
    });
  }
  return tiles;
}

export function orderTiles(tiles: StageTile[], order: string[]): StageTile[] {
  const byKey = new Map(tiles.map((t) => [t.key, t]));
  const ordered = order.map((k) => byKey.get(k)).filter((t): t is StageTile => Boolean(t));
  const missing = tiles.filter((t) => !order.includes(t.key));
  return [...ordered, ...missing];
}
