import { describe, expect, it } from "vitest";
import {
  CONTENT_KEY,
  DEFAULT_FILMSTRIP_RATIO,
  LOCAL_KEY,
  MAX_FILMSTRIP_RATIO,
  MIN_FILMSTRIP_RATIO,
  applyPrefs,
  clampRatio,
  initialLayoutState,
  layoutReducer,
  pickPrefs,
  type LayoutState,
} from "./layoutMachine";

const A = "attendee:a";
const B = "attendee:b";

function withTiles(
  keys: string[],
  state: LayoutState = initialLayoutState,
): LayoutState {
  return layoutReducer(state, { type: "TILES_CHANGED", keys });
}

describe("layoutReducer", () => {
  describe("TILES_CHANGED", () => {
    it("appends new tiles in arrival order and keeps the existing order", () => {
      const first = withTiles([LOCAL_KEY, A]);
      expect(first.order).toEqual([LOCAL_KEY, A]);
      const second = withTiles([B, A, LOCAL_KEY], first);
      expect(second.order).toEqual([LOCAL_KEY, A, B]);
    });

    it("drops tiles that left and keeps grid mode", () => {
      const state = withTiles([LOCAL_KEY, A, B]);
      const next = withTiles([LOCAL_KEY, B], state);
      expect(next.order).toEqual([LOCAL_KEY, B]);
      expect(next.mode).toBe("grid");
    });

    it("auto-spotlights a new content share and restores grid when it ends", () => {
      const grid = withTiles([LOCAL_KEY, A]);
      const sharing = withTiles([LOCAL_KEY, A, CONTENT_KEY], grid);
      expect(sharing).toMatchObject({
        mode: "spotlight",
        spotlightKey: CONTENT_KEY,
        spotlightSource: "content",
        resumeMode: "grid",
      });
      const ended = withTiles([LOCAL_KEY, A], sharing);
      expect(ended).toMatchObject({
        mode: "grid",
        spotlightKey: null,
        spotlightSource: null,
        resumeMode: null,
      });
      expect(ended.order).toEqual([LOCAL_KEY, A]);
    });

    it("does not steal the spotlight from a tile the user pinned", () => {
      const pinned = layoutReducer(withTiles([LOCAL_KEY, A]), {
        type: "PIN",
        key: A,
      });
      const sharing = withTiles([LOCAL_KEY, A, CONTENT_KEY], pinned);
      expect(sharing.spotlightKey).toBe(A);
      expect(sharing.spotlightSource).toBe("user");
      expect(sharing.order).toEqual([LOCAL_KEY, A, CONTENT_KEY]);
    });

    it("keeps an existing resume mode when content arrives during an automatic spotlight", () => {
      const state: LayoutState = {
        ...initialLayoutState,
        mode: "spotlight",
        order: [LOCAL_KEY],
        spotlightKey: LOCAL_KEY,
        spotlightSource: "content",
        resumeMode: "grid",
      };
      const next = withTiles([LOCAL_KEY, CONTENT_KEY], state);
      expect(next.spotlightKey).toBe(CONTENT_KEY);
      expect(next.resumeMode).toBe("grid");
    });

    it("unspotlights when the pinned tile leaves and restores the resume mode", () => {
      const pinned = layoutReducer(withTiles([LOCAL_KEY, A]), {
        type: "PIN",
        key: A,
      });
      const next = withTiles([LOCAL_KEY], pinned);
      expect(next).toMatchObject({
        mode: "grid",
        spotlightKey: null,
        spotlightSource: null,
        resumeMode: null,
      });
    });

    it("picks the first tile when spotlight mode has nothing pinned", () => {
      const state: LayoutState = {
        ...initialLayoutState,
        mode: "spotlight",
        order: [],
      };
      const next = withTiles([A, B], state);
      expect(next.spotlightKey).toBe(A);
      expect(next.spotlightSource).toBe("auto");
    });

    it("features the remembered speaker when spotlight mode gets its tiles", () => {
      const state: LayoutState = {
        ...initialLayoutState,
        mode: "spotlight",
        order: [],
        speakerKey: B,
      };
      expect(withTiles([A, B], state)).toMatchObject({
        spotlightKey: B,
        spotlightSource: "auto",
      });
    });

    it("falls back to grid when spotlight mode has no tiles at all", () => {
      const state: LayoutState = {
        ...initialLayoutState,
        mode: "spotlight",
        order: [],
      };
      expect(withTiles([], state).mode).toBe("grid");
    });
  });

  describe("PIN / UNPIN", () => {
    it("pins a known tile, remembering the mode to come back to", () => {
      const next = layoutReducer(withTiles([LOCAL_KEY, A]), {
        type: "PIN",
        key: A,
      });
      expect(next).toMatchObject({
        mode: "spotlight",
        spotlightKey: A,
        spotlightSource: "user",
        resumeMode: "grid",
      });
    });

    it("re-pinning while already in spotlight keeps the original resume mode", () => {
      const first = layoutReducer(withTiles([LOCAL_KEY, A]), {
        type: "PIN",
        key: A,
      });
      const second = layoutReducer(first, { type: "PIN", key: LOCAL_KEY });
      expect(second.spotlightKey).toBe(LOCAL_KEY);
      expect(second.resumeMode).toBe("grid");
    });

    it("ignores pinning a tile that is not on stage", () => {
      const state = withTiles([LOCAL_KEY]);
      expect(layoutReducer(state, { type: "PIN", key: "attendee:ghost" })).toBe(
        state,
      );
    });

    it("unpinning returns to the resume mode, defaulting to grid", () => {
      const pinned = layoutReducer(withTiles([LOCAL_KEY, A]), {
        type: "PIN",
        key: A,
      });
      expect(layoutReducer(pinned, { type: "UNPIN" })).toMatchObject({
        mode: "grid",
        spotlightKey: null,
      });
      expect(layoutReducer(initialLayoutState, { type: "UNPIN" }).mode).toBe(
        "grid",
      );
    });
  });

  describe("SET_MODE", () => {
    it("is a no-op when the mode is unchanged", () => {
      const state = withTiles([LOCAL_KEY]);
      expect(layoutReducer(state, { type: "SET_MODE", mode: "grid" })).toBe(
        state,
      );
    });

    it("spotlights the first tile when switching to spotlight", () => {
      const next = layoutReducer(withTiles([LOCAL_KEY, A]), {
        type: "SET_MODE",
        mode: "spotlight",
      });
      expect(next).toMatchObject({
        mode: "spotlight",
        spotlightKey: LOCAL_KEY,
        spotlightSource: "auto",
        resumeMode: "grid",
      });
    });

    it("refuses spotlight with no tiles", () => {
      expect(
        layoutReducer(initialLayoutState, {
          type: "SET_MODE",
          mode: "spotlight",
        }),
      ).toBe(initialLayoutState);
    });

    it("switching to grid clears every spotlight field", () => {
      const spot = layoutReducer(withTiles([LOCAL_KEY, A]), {
        type: "SET_MODE",
        mode: "spotlight",
      });
      expect(
        layoutReducer(spot, { type: "SET_MODE", mode: "grid" }),
      ).toMatchObject({
        mode: "grid",
        spotlightKey: null,
        spotlightSource: null,
        resumeMode: null,
      });
    });
  });

  describe("SPEAKER_CHANGED", () => {
    const speaker = (state: LayoutState, key: string | null): LayoutState =>
      layoutReducer(state, { type: "SPEAKER_CHANGED", key });
    const spotlight = (state: LayoutState): LayoutState =>
      layoutReducer(state, { type: "SET_MODE", mode: "spotlight" });

    it("remembers the speaker in grid mode without opening a spotlight", () => {
      const next = speaker(withTiles([LOCAL_KEY, A, B]), A);
      expect(next).toMatchObject({
        mode: "grid",
        spotlightKey: null,
        spotlightSource: null,
        speakerKey: A,
      });
    });

    it("an automatic spotlight follows the speaker", () => {
      const next = speaker(spotlight(withTiles([LOCAL_KEY, A, B])), B);
      expect(next).toMatchObject({
        mode: "spotlight",
        spotlightKey: B,
        spotlightSource: "auto",
        speakerKey: B,
      });
    });

    it("entering spotlight mode features whoever spoke last", () => {
      const next = spotlight(speaker(withTiles([LOCAL_KEY, A, B]), B));
      expect(next).toMatchObject({
        spotlightKey: B,
        spotlightSource: "auto",
        resumeMode: "grid",
      });
    });

    it("keeps the current tile when the speaker is unknown or gone", () => {
      const spot = speaker(spotlight(withTiles([LOCAL_KEY, A, B])), B);
      expect(speaker(spot, "attendee:ghost").spotlightKey).toBe(B);
      expect(speaker(spot, null)).toMatchObject({
        spotlightKey: B,
        speakerKey: null,
      });
    });

    it("never moves a tile the user pinned", () => {
      const pinned = layoutReducer(withTiles([LOCAL_KEY, A, B]), {
        type: "PIN",
        key: A,
      });
      expect(speaker(pinned, B)).toMatchObject({
        spotlightKey: A,
        spotlightSource: "user",
        speakerKey: B,
      });
    });

    it("never moves a screen share", () => {
      const sharing = withTiles(
        [LOCAL_KEY, A, CONTENT_KEY],
        spotlight(withTiles([LOCAL_KEY, A])),
      );
      expect(sharing.spotlightSource).toBe("content");
      expect(speaker(sharing, A)).toMatchObject({
        spotlightKey: CONTENT_KEY,
        spotlightSource: "content",
        speakerKey: A,
      });
    });

    it("the speaker's tile is ordinary: it can still be unpinned back to the grid", () => {
      const spot = speaker(spotlight(withTiles([LOCAL_KEY, A, B])), B);
      expect(layoutReducer(spot, { type: "UNPIN" })).toMatchObject({
        mode: "grid",
        spotlightKey: null,
        speakerKey: B,
      });
    });
  });

  describe("MOVE", () => {
    const state = withTiles([LOCAL_KEY, A, B]);

    it("moves a tile one step in either direction", () => {
      expect(
        layoutReducer(state, { type: "MOVE", key: A, direction: 1 }).order,
      ).toEqual([LOCAL_KEY, B, A]);
      expect(
        layoutReducer(state, { type: "MOVE", key: A, direction: -1 }).order,
      ).toEqual([A, LOCAL_KEY, B]);
    });

    it("leaves the order alone at the edges or for unknown keys", () => {
      expect(
        layoutReducer(state, { type: "MOVE", key: LOCAL_KEY, direction: -1 })
          .order,
      ).toBe(state.order);
      expect(
        layoutReducer(state, { type: "MOVE", key: B, direction: 1 }).order,
      ).toBe(state.order);
      expect(
        layoutReducer(state, { type: "MOVE", key: "nope", direction: 1 }).order,
      ).toBe(state.order);
    });
  });

  describe("REORDER", () => {
    const state = withTiles([LOCAL_KEY, A, B]);

    it("drops a tile at another tile's position", () => {
      expect(
        layoutReducer(state, { type: "REORDER", from: B, to: LOCAL_KEY }).order,
      ).toEqual([B, LOCAL_KEY, A]);
      expect(
        layoutReducer(state, { type: "REORDER", from: LOCAL_KEY, to: B }).order,
      ).toEqual([A, B, LOCAL_KEY]);
    });

    it("ignores unknown or identical keys", () => {
      expect(
        layoutReducer(state, { type: "REORDER", from: "nope", to: A }).order,
      ).toBe(state.order);
      expect(
        layoutReducer(state, { type: "REORDER", from: A, to: "nope" }).order,
      ).toBe(state.order);
      expect(
        layoutReducer(state, { type: "REORDER", from: A, to: A }).order,
      ).toBe(state.order);
    });
  });

  it("SET_TILE_SIZE stores the preset", () => {
    expect(
      layoutReducer(initialLayoutState, {
        type: "SET_TILE_SIZE",
        size: "large",
      }).tileSize,
    ).toBe("large");
  });

  it("SET_FILMSTRIP_RATIO clamps to the allowed range", () => {
    expect(
      layoutReducer(initialLayoutState, {
        type: "SET_FILMSTRIP_RATIO",
        ratio: 0.3,
      }).filmstripRatio,
    ).toBe(0.3);
    expect(
      layoutReducer(initialLayoutState, {
        type: "SET_FILMSTRIP_RATIO",
        ratio: 0,
      }).filmstripRatio,
    ).toBe(MIN_FILMSTRIP_RATIO);
    expect(
      layoutReducer(initialLayoutState, {
        type: "SET_FILMSTRIP_RATIO",
        ratio: 2,
      }).filmstripRatio,
    ).toBe(MAX_FILMSTRIP_RATIO);
  });
});

describe("clampRatio", () => {
  it("bounds the ratio between the min and max", () => {
    expect(clampRatio(-1)).toBe(MIN_FILMSTRIP_RATIO);
    expect(clampRatio(0.5)).toBe(MAX_FILMSTRIP_RATIO);
    expect(clampRatio(DEFAULT_FILMSTRIP_RATIO)).toBe(DEFAULT_FILMSTRIP_RATIO);
  });
});

describe("prefs", () => {
  it("pickPrefs extracts only the persisted preferences", () => {
    const state = {
      ...initialLayoutState,
      tileSize: "small" as const,
      filmstripRatio: 0.3,
      order: [A],
    };
    expect(pickPrefs(state)).toEqual({
      tileSize: "small",
      filmstripRatio: 0.3,
    });
  });

  it("applyPrefs returns the same state for null prefs", () => {
    expect(applyPrefs(initialLayoutState, null)).toBe(initialLayoutState);
  });

  it("applyPrefs applies a valid size and clamps the ratio", () => {
    const next = applyPrefs(initialLayoutState, {
      tileSize: "medium",
      filmstripRatio: 0.9,
    });
    expect(next.tileSize).toBe("medium");
    expect(next.filmstripRatio).toBe(MAX_FILMSTRIP_RATIO);
  });

  it("applyPrefs ignores unknown sizes and non-numeric ratios", () => {
    const bogus = {
      tileSize: "huge",
      filmstripRatio: "wide",
    } as unknown as Parameters<typeof applyPrefs>[1];
    const next = applyPrefs(initialLayoutState, bogus);
    expect(next.tileSize).toBe("fit");
    expect(next.filmstripRatio).toBe(DEFAULT_FILMSTRIP_RATIO);
    expect(applyPrefs(initialLayoutState, {}).tileSize).toBe("fit");
  });
});

describe("layoutReducer — unpin while a share is active", () => {
  it("hands the stage to the shared screen instead of dropping to grid", () => {
    let s = layoutReducer(initialLayoutState, {
      type: "TILES_CHANGED",
      keys: ["local", "attendee:a"],
    });
    s = layoutReducer(s, { type: "PIN", key: "attendee:a" });
    s = layoutReducer(s, {
      type: "TILES_CHANGED",
      keys: ["content", "local", "attendee:a"],
    });
    expect(s.spotlightKey).toBe("attendee:a");
    s = layoutReducer(s, { type: "UNPIN" });
    expect(s.mode).toBe("spotlight");
    expect(s.spotlightKey).toBe("content");
    expect(s.spotlightSource).toBe("content");
    const ended = layoutReducer(s, {
      type: "TILES_CHANGED",
      keys: ["local", "attendee:a"],
    });
    expect(ended.mode).toBe("grid");
    expect(ended.spotlightKey).toBeNull();
  });

  it("unpinning the share itself returns to the previous layout", () => {
    let s = layoutReducer(initialLayoutState, {
      type: "TILES_CHANGED",
      keys: ["content", "local"],
    });
    expect(s.spotlightKey).toBe("content");
    s = layoutReducer(s, { type: "UNPIN" });
    expect(s.mode).toBe("grid");
  });
});
