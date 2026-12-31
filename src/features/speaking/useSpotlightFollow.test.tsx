import { describe, expect, it } from "vitest";
import { act } from "@testing-library/react";
import { LayoutProbe, LayoutSeed, readLayout } from "../../test/layout";
import {
  connectFakeMeeting,
  fakeStore,
  renderInMeeting,
} from "../../test/meeting";
import { LOCAL_ATTENDEE_ID } from "../../sdk/fake/store";
import { speakerTileKey, useSpotlightFollow } from "./useSpotlightFollow";

function Follower(): null {
  useSpotlightFollow();
  return null;
}

describe("speakerTileKey", () => {
  it("maps the local attendee to the local tile and others to attendee tiles", () => {
    expect(speakerTileKey(null, "me")).toBeNull();
    expect(speakerTileKey("me", "me")).toBe("local");
    expect(speakerTileKey("x", "me")).toBe("attendee:x");
    expect(speakerTileKey("x", null)).toBe("attendee:x");
  });
});

describe("useSpotlightFollow", () => {
  it("tells the layout machine who is talking, using tile keys", () => {
    const [ada] = connectFakeMeeting({ remotes: [{ name: "Ada" }] });
    renderInMeeting(
      <>
        <LayoutSeed
          keys={["local", `attendee:${ada}`]}
          events={[{ type: "SET_MODE", mode: "spotlight" }]}
        />
        <LayoutProbe />
        <Follower />
      </>,
    );
    expect(readLayout()).toMatchObject({
      mode: "spotlight",
      spotlightKey: "local",
      spotlightSource: "auto",
      speakerKey: null,
    });

    act(() => fakeStore.setSpeaking(ada, true));
    expect(readLayout()).toMatchObject({
      spotlightKey: `attendee:${ada}`,
      speakerKey: `attendee:${ada}`,
    });

    act(() => fakeStore.removeAttendee(ada));
    act(() => fakeStore.setSpeaking(LOCAL_ATTENDEE_ID, true));
    expect(readLayout().speakerKey).toBe("local");
  });
});
