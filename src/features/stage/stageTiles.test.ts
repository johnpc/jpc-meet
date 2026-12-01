import { describe, expect, it } from "vitest";
import { CONTENT_KEY, LOCAL_KEY } from "../layout/layoutMachine";
import { attendeeKey, buildStageTiles, orderTiles, type BuildTilesInput, type StageTile } from "./stageTiles";

const names: Record<string, string> = { "attendee-1": "Ada", "attendee-2": "Grace" };

const base: BuildTilesInput = {
  localAttendeeId: "attendee-local",
  localName: "Me",
  remoteAttendeeIds: ["attendee-local", "attendee-1", "attendee-2"],
  attendeeIdToTileId: { "attendee-1": 11 },
  nameOf: (id) => names[id] ?? "Guest",
  contentTileId: null,
  sharingAttendeeId: null,
};

describe("buildStageTiles", () => {
  it("puts the local tile first and skips the local id in the roster", () => {
    const tiles = buildStageTiles(base);
    expect(tiles.map((t) => t.key)).toEqual([LOCAL_KEY, attendeeKey("attendee-1"), attendeeKey("attendee-2")]);
    expect(tiles[0]).toMatchObject({ kind: "local", name: "Me", attendeeId: "attendee-local", tileId: null, isSharing: false });
  });

  it("attaches remote video tile ids where a camera is on", () => {
    const [, ada, grace] = buildStageTiles(base);
    expect(ada).toMatchObject({ kind: "attendee", name: "Ada", tileId: 11 });
    expect(grace).toMatchObject({ kind: "attendee", name: "Grace", tileId: null });
  });

  it("prepends a content tile named after the remote presenter and flags them", () => {
    const tiles = buildStageTiles({ ...base, contentTileId: 99, sharingAttendeeId: "attendee-1" });
    expect(tiles[0]).toMatchObject({ key: CONTENT_KEY, kind: "content", name: "Ada's screen", attendeeId: "attendee-1", tileId: 99, isSharing: true });
    expect(tiles.find((t) => t.key === attendeeKey("attendee-1"))?.isSharing).toBe(true);
    expect(tiles.find((t) => t.key === LOCAL_KEY)?.isSharing).toBe(false);
  });

  it("names the content tile 'Your screen' and flags the local tile when you present", () => {
    const tiles = buildStageTiles({ ...base, contentTileId: 5, sharingAttendeeId: "attendee-local" });
    expect(tiles[0].name).toBe("Your screen");
    expect(tiles[1]).toMatchObject({ kind: "local", isSharing: true });
  });

  it("falls back to 'Someone' when the sharer is unknown", () => {
    const tiles = buildStageTiles({ ...base, contentTileId: 5, sharingAttendeeId: null });
    expect(tiles[0]).toMatchObject({ name: "Someone's screen", attendeeId: null });
  });

  it("works before the local attendee id is known", () => {
    const tiles = buildStageTiles({ ...base, localAttendeeId: null, remoteAttendeeIds: ["attendee-1"], contentTileId: 5, sharingAttendeeId: "attendee-1" });
    expect(tiles.map((t) => t.key)).toEqual([CONTENT_KEY, LOCAL_KEY, attendeeKey("attendee-1")]);
    expect(tiles[1].isSharing).toBe(false);
  });
});

describe("orderTiles", () => {
  const tiles = buildStageTiles(base);
  const key = (t: StageTile): string => t.key;

  it("follows the given order and appends tiles the order does not know", () => {
    const ordered = orderTiles(tiles, [attendeeKey("attendee-2"), LOCAL_KEY]);
    expect(ordered.map(key)).toEqual([attendeeKey("attendee-2"), LOCAL_KEY, attendeeKey("attendee-1")]);
  });

  it("ignores keys in the order that have no tile", () => {
    expect(orderTiles(tiles, ["attendee:ghost", LOCAL_KEY]).map(key)).toEqual([LOCAL_KEY, attendeeKey("attendee-1"), attendeeKey("attendee-2")]);
  });

  it("returns tiles unchanged for an empty order", () => {
    expect(orderTiles(tiles, []).map(key)).toEqual(tiles.map(key));
  });
});
