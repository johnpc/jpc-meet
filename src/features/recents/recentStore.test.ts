import { describe, expect, it } from "vitest";
import { installMemoryLocalStorage } from "../../test/storage";
import {
  describeJoinedAt,
  forgetMeeting,
  loadRecentMeetings,
  MAX_RECENT_MEETINGS,
  RECENT_MEETINGS_KEY,
  rememberMeeting,
} from "./recentStore";

const storage = installMemoryLocalStorage();

describe("recent meetings storage", () => {
  it("starts empty and remembers joins newest first", () => {
    expect(loadRecentMeetings()).toEqual([]);
    rememberMeeting("first", undefined, 1000);
    rememberMeeting("second", undefined, 2000);
    expect(loadRecentMeetings().map((m) => m.pin)).toEqual(["second", "first"]);
  });

  it("re-joining an old meeting moves it to the top instead of duplicating it", () => {
    rememberMeeting("a", undefined, 1000);
    rememberMeeting("b", undefined, 2000);
    rememberMeeting("a", undefined, 3000);
    expect(loadRecentMeetings()).toEqual([
      { pin: "a", joinedAt: 3000 },
      { pin: "b", joinedAt: 2000 },
    ]);
  });

  it("keeps only the most recent entries", () => {
    for (let i = 0; i < MAX_RECENT_MEETINGS + 3; i++)
      rememberMeeting(`m${i}`, undefined, i);
    const pins = loadRecentMeetings().map((m) => m.pin);
    expect(pins).toHaveLength(MAX_RECENT_MEETINGS);
    expect(pins[0]).toBe(`m${MAX_RECENT_MEETINGS + 2}`);
    expect(pins).not.toContain("m0");
  });

  it("sorts stored entries by join time even if written out of order", () => {
    storage.current.setItem(
      RECENT_MEETINGS_KEY,
      JSON.stringify([
        { pin: "old", joinedAt: 1 },
        { pin: "new", joinedAt: 9 },
      ]),
    );
    expect(loadRecentMeetings().map((m) => m.pin)).toEqual(["new", "old"]);
  });

  it("forgets a meeting", () => {
    rememberMeeting("keep", undefined, 1);
    rememberMeeting("drop", undefined, 2);
    expect(forgetMeeting("drop").map((m) => m.pin)).toEqual(["keep"]);
    expect(loadRecentMeetings().map((m) => m.pin)).toEqual(["keep"]);
  });

  it("ignores corrupt or malformed storage", () => {
    storage.current.setItem(RECENT_MEETINGS_KEY, "{nope");
    expect(loadRecentMeetings()).toEqual([]);
    storage.current.setItem(RECENT_MEETINGS_KEY, JSON.stringify({ pin: "x" }));
    expect(loadRecentMeetings()).toEqual([]);
    storage.current.setItem(
      RECENT_MEETINGS_KEY,
      JSON.stringify([{ pin: "" }, { pin: "ok", joinedAt: 5 }, 7, null]),
    );
    expect(loadRecentMeetings()).toEqual([{ pin: "ok", joinedAt: 5 }]);
  });

  it("is best-effort when storage is missing or throws", () => {
    expect(loadRecentMeetings(null)).toEqual([]);
    expect(rememberMeeting("x", null, 1)).toEqual([{ pin: "x", joinedAt: 1 }]);
    const throwing = {
      getItem: (): string | null => {
        throw new Error("blocked");
      },
      setItem: (): void => {
        throw new Error("blocked");
      },
    };
    expect(loadRecentMeetings(throwing)).toEqual([]);
    expect(rememberMeeting("x", throwing, 1)).toEqual([
      { pin: "x", joinedAt: 1 },
    ]);
    expect(forgetMeeting("x", throwing)).toEqual([]);
  });
});

describe("describeJoinedAt", () => {
  const now = Date.UTC(2026, 11, 31, 12, 0, 0);
  const min = 60_000;
  it("describes relative ages", () => {
    expect(describeJoinedAt(now, now)).toBe("just now");
    expect(describeJoinedAt(now + 5000, now)).toBe("just now");
    expect(describeJoinedAt(now - 5 * min, now)).toBe("5 min ago");
    expect(describeJoinedAt(now - 3 * 60 * min, now)).toBe("3 h ago");
    expect(describeJoinedAt(now - 30 * 60 * min, now)).toBe("yesterday");
    expect(describeJoinedAt(now - 4 * 24 * 60 * min, now)).toBe("4 days ago");
    expect(describeJoinedAt(now - 40 * 24 * 60 * min, now)).toMatch(/Nov/);
  });
});
