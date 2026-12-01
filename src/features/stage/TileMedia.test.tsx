import { describe, expect, it } from "vitest";
import { act, screen } from "@testing-library/react";
import { connectFakeMeeting, fakeStore, renderInMeeting } from "../../test/meeting";
import type { StageTile } from "./stageTiles";
import { Avatar, TileMedia, initialsOf } from "./TileMedia";

const local: StageTile = { key: "local", kind: "local", name: "Ada Lovelace", attendeeId: "attendee-local", tileId: null, isSharing: false, paused: false };

describe("initialsOf", () => {
  it("takes the first letter of up to two words, upper-cased", () => {
    expect(initialsOf("Ada Lovelace")).toBe("AL");
    expect(initialsOf("grace")).toBe("G");
    expect(initialsOf("  Margaret   Heafield Hamilton ")).toBe("MH");
    expect(initialsOf("")).toBe("");
  });
});

describe("Avatar", () => {
  it("shows the initials, or a question mark for an empty name", () => {
    renderInMeeting(<Avatar name="Ada Lovelace" />);
    expect(screen.getByTestId("tile-avatar")).toHaveTextContent("AL");
  });

  it("falls back to '?' when there are no initials", () => {
    renderInMeeting(<Avatar name="   " />);
    expect(screen.getByTestId("tile-avatar")).toHaveTextContent("?");
  });
});

describe("TileMedia", () => {
  it("shows your avatar until your camera is on, then your video", () => {
    connectFakeMeeting();
    const { container } = renderInMeeting(<TileMedia tile={local} />);
    expect(screen.getByTestId("tile-avatar")).toHaveTextContent("AL");
    act(() => fakeStore.toggleLocalVideo());
    expect(screen.queryByTestId("tile-avatar")).not.toBeInTheDocument();
    expect(container.querySelector("canvas")).not.toBeNull();
  });

  it("shows a remote attendee's video when they have a tile, otherwise their avatar", () => {
    const [ada] = connectFakeMeeting({ remotes: [{ name: "Ada Lovelace", video: true }] });
    const tileId = fakeStore.getSnapshot().tiles[0].tileId;
    const withVideo: StageTile = { key: `attendee:${ada}`, kind: "attendee", name: "Ada Lovelace", attendeeId: ada, tileId, isSharing: false, paused: false };
    const { container, rerender } = renderInMeeting(<TileMedia tile={withVideo} />);
    expect(container.querySelector("canvas")).not.toBeNull();
    rerender(<TileMedia tile={{ ...withVideo, tileId: null }} />);
    expect(screen.getByTestId("tile-avatar")).toHaveTextContent("AL");
  });

  it("renders the shared screen for the content tile", () => {
    const [ada] = connectFakeMeeting({ remotes: [{ name: "Ada Lovelace" }] });
    const content: StageTile = { key: "content", kind: "content", name: "Ada's screen", attendeeId: ada, tileId: 7, isSharing: true, paused: false };
    const { container } = renderInMeeting(<TileMedia tile={content} />);
    expect(container.querySelector("canvas")).toBeNull();
    act(() => fakeStore.startRemoteShare(ada));
    expect(container.querySelector("canvas")).not.toBeNull();
  });
});
