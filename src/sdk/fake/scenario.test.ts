import { describe, it, expect } from "vitest";
import { PEOPLE, applyScenario, parseScenario } from "./scenario";
import { FakeMeetingStore } from "./store";

describe("parseScenario", () => {
  it("defaults to the pair scenario when no fake param is given", () => {
    expect(parseScenario("")).toBe("pair");
    expect(parseScenario("?other=1")).toBe("pair");
  });

  it("falls back to pair for unknown scenario names", () => {
    expect(parseScenario("?fake=bogus")).toBe("pair");
  });

  it.each(["solo", "pair", "crowd", "share", "denied", "joinfail", "nocaptions"] as const)(
    "recognises the %s scenario",
    (name) => {
      expect(parseScenario(`?fake=${name}`)).toBe(name);
    },
  );
});

describe("applyScenario", () => {
  it("solo adds nobody", () => {
    const store = new FakeMeetingStore();
    applyScenario(store, "solo");
    expect(store.getSnapshot().attendees).toHaveLength(0);
  });

  it("pair adds one remote with camera on", () => {
    const store = new FakeMeetingStore();
    applyScenario(store, "pair");
    const { attendees, tiles } = store.getSnapshot();
    expect(attendees.map((a) => a.name)).toEqual([PEOPLE[0]]);
    expect(tiles).toHaveLength(1);
  });

  it("crowd adds six people, every third with the camera off", () => {
    const store = new FakeMeetingStore();
    applyScenario(store, "crowd");
    const { attendees } = store.getSnapshot();
    expect(attendees.map((a) => a.name)).toEqual(PEOPLE.slice(0, 6));
    expect(attendees.map((a) => a.status.videoEnabled)).toEqual([true, true, false, true, true, false]);
  });

  it("share seeds two people with the first one presenting", () => {
    const store = new FakeMeetingStore();
    applyScenario(store, "share");
    const { attendees, contentShare } = store.getSnapshot();
    expect(attendees).toHaveLength(2);
    expect(contentShare?.attendeeId).toBe(attendees[0].id);
    expect(attendees[0].status.sharingContent).toBe(true);
  });

  it("denied seeds one person and blocks local screen share", () => {
    const store = new FakeMeetingStore();
    applyScenario(store, "denied");
    expect(store.getSnapshot().attendees).toHaveLength(1);
    expect(store.getSnapshot().denyShare).toBe(true);
  });

  it("joinfail leaves the room untouched (the backend rejects the join instead)", () => {
    const store = new FakeMeetingStore();
    applyScenario(store, "joinfail");
    expect(store.getSnapshot().attendees).toHaveLength(0);
  });

  it("nocaptions seeds one person; the backend refuses to start captions instead", () => {
    const store = new FakeMeetingStore();
    applyScenario(store, "nocaptions");
    expect(store.getSnapshot().attendees).toHaveLength(1);
    expect(store.getSnapshot().transcribing).toBe(false);
  });
});
