/**
 * Stage layout: how participant tiles are arranged and sized.
 *
 * Tiles are addressed by stable keys ("local", "attendee:<id>", "content").
 * The reducer owns ordering, spotlight (one big tile + filmstrip), the user's
 * tile-size preference and the filmstrip split. Content share auto-spotlights
 * and restores the previous layout when it ends, unless the user pinned
 * something themselves in the meantime.
 *
 * Spotlight priority: a user pin ("user") beats a screen share ("content"),
 * which beats the automatic pick ("auto"). An automatic spotlight follows the
 * active speaker (SPEAKER_CHANGED, fed by src/features/speaking) and falls
 * back to the first tile until anyone has spoken.
 */
export const CONTENT_KEY = "content";
export const LOCAL_KEY = "local";

export type LayoutMode = "grid" | "spotlight";
export type TileSize = "fit" | "small" | "medium" | "large";
export type SpotlightSource = "user" | "content" | "auto";

export interface LayoutState {
  mode: LayoutMode;
  order: string[];
  spotlightKey: string | null;
  spotlightSource: SpotlightSource | null;
  /** Tile of the current active speaker (null until someone talks). */
  speakerKey: string | null;
  /** Mode to restore when an automatic spotlight ends. */
  resumeMode: LayoutMode | null;
  tileSize: TileSize;
  /** Fraction of the stage given to the filmstrip in spotlight mode. */
  filmstripRatio: number;
}

export type LayoutEvent =
  | { type: "TILES_CHANGED"; keys: string[] }
  | { type: "PIN"; key: string }
  | { type: "UNPIN" }
  | { type: "SET_MODE"; mode: LayoutMode }
  | { type: "SPEAKER_CHANGED"; key: string | null }
  | { type: "MOVE"; key: string; direction: -1 | 1 }
  | { type: "REORDER"; from: string; to: string }
  | { type: "SET_TILE_SIZE"; size: TileSize }
  | { type: "SET_FILMSTRIP_RATIO"; ratio: number };

export const MIN_FILMSTRIP_RATIO = 0.12;
export const MAX_FILMSTRIP_RATIO = 0.45;
export const DEFAULT_FILMSTRIP_RATIO = 0.22;

export const initialLayoutState: LayoutState = {
  mode: "grid",
  order: [],
  spotlightKey: null,
  spotlightSource: null,
  speakerKey: null,
  resumeMode: null,
  tileSize: "fit",
  filmstripRatio: DEFAULT_FILMSTRIP_RATIO,
};

export function clampRatio(ratio: number): number {
  return Math.min(MAX_FILMSTRIP_RATIO, Math.max(MIN_FILMSTRIP_RATIO, ratio));
}

function syncOrder(order: string[], keys: string[]): string[] {
  const kept = order.filter((k) => keys.includes(k));
  const added = keys.filter((k) => !kept.includes(k));
  return [...kept, ...added];
}

/** What an automatic spotlight shows: the active speaker if present, else the first tile. */
function autoKey(state: LayoutState): string | null {
  if (state.speakerKey && state.order.includes(state.speakerKey))
    return state.speakerKey;
  return state.order[0] ?? null;
}

function spotlightAuto(state: LayoutState): LayoutState {
  return {
    ...state,
    mode: "spotlight",
    spotlightKey: autoKey(state),
    spotlightSource: "auto",
  };
}

function speakerChanged(state: LayoutState, key: string | null): LayoutState {
  const next = { ...state, speakerKey: key };
  const follows = next.mode === "spotlight" && next.spotlightSource === "auto";
  if (!follows || !key || !next.order.includes(key)) return next;
  return { ...next, spotlightKey: key };
}

function spotlightContent(state: LayoutState): LayoutState {
  return {
    ...state,
    mode: "spotlight",
    spotlightKey: CONTENT_KEY,
    spotlightSource: "content",
    resumeMode:
      state.resumeMode ?? (state.mode === "spotlight" ? "grid" : state.mode),
  };
}

function unspotlight(state: LayoutState): LayoutState {
  return {
    ...state,
    mode: state.resumeMode ?? "grid",
    spotlightKey: null,
    spotlightSource: null,
    resumeMode: null,
  };
}

function tilesChanged(state: LayoutState, keys: string[]): LayoutState {
  const order = syncOrder(state.order, keys);
  const hadContent = state.order.includes(CONTENT_KEY);
  const hasContent = keys.includes(CONTENT_KEY);
  let next: LayoutState = { ...state, order };

  if (next.spotlightKey && !keys.includes(next.spotlightKey)) {
    next = unspotlight(next);
  }
  if (hasContent && !hadContent && next.spotlightSource !== "user") {
    next = spotlightContent({ ...next, mode: state.mode });
  }
  if (next.mode === "spotlight" && !next.spotlightKey) {
    next = order.length ? spotlightAuto(next) : { ...next, mode: "grid" };
  }
  return next;
}

function move(order: string[], key: string, direction: -1 | 1): string[] {
  const from = order.indexOf(key);
  const to = from + direction;
  if (from < 0 || to < 0 || to >= order.length) return order;
  const next = [...order];
  next.splice(from, 1);
  next.splice(to, 0, key);
  return next;
}

function reorder(order: string[], from: string, to: string): string[] {
  const fromIdx = order.indexOf(from);
  const toIdx = order.indexOf(to);
  if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) return order;
  const next = [...order];
  next.splice(fromIdx, 1);
  next.splice(toIdx, 0, from);
  return next;
}

function setMode(state: LayoutState, mode: LayoutMode): LayoutState {
  if (mode === state.mode) return state;
  if (mode === "grid") {
    return {
      ...state,
      mode: "grid",
      spotlightKey: null,
      spotlightSource: null,
      resumeMode: null,
    };
  }
  return state.order.length
    ? spotlightAuto({ ...state, resumeMode: "grid" })
    : state;
}

export function layoutReducer(
  state: LayoutState,
  event: LayoutEvent,
): LayoutState {
  switch (event.type) {
    case "TILES_CHANGED":
      return tilesChanged(state, event.keys);
    case "PIN":
      if (!state.order.includes(event.key)) return state;
      return {
        ...state,
        mode: "spotlight",
        spotlightKey: event.key,
        spotlightSource: "user",
        resumeMode: state.mode === "spotlight" ? state.resumeMode : state.mode,
      };
    case "UNPIN":
      // Unpinning a person while someone shares hands the stage to the share.
      if (
        state.order.includes(CONTENT_KEY) &&
        state.spotlightKey !== CONTENT_KEY
      ) {
        return spotlightContent(state);
      }
      return unspotlight(state);
    case "SET_MODE":
      return setMode(state, event.mode);
    case "SPEAKER_CHANGED":
      return speakerChanged(state, event.key);
    case "MOVE":
      return { ...state, order: move(state.order, event.key, event.direction) };
    case "REORDER":
      return { ...state, order: reorder(state.order, event.from, event.to) };
    case "SET_TILE_SIZE":
      return { ...state, tileSize: event.size };
    case "SET_FILMSTRIP_RATIO":
      return { ...state, filmstripRatio: clampRatio(event.ratio) };
  }
}

/** Persisted user preferences (never the transient spotlight/order). */
export interface LayoutPrefs {
  tileSize: TileSize;
  filmstripRatio: number;
}

export function pickPrefs(state: LayoutState): LayoutPrefs {
  return { tileSize: state.tileSize, filmstripRatio: state.filmstripRatio };
}

export function applyPrefs(
  state: LayoutState,
  prefs: Partial<LayoutPrefs> | null,
): LayoutState {
  if (!prefs) return state;
  const sizes: TileSize[] = ["fit", "small", "medium", "large"];
  return {
    ...state,
    tileSize:
      prefs.tileSize && sizes.includes(prefs.tileSize)
        ? prefs.tileSize
        : state.tileSize,
    filmstripRatio:
      typeof prefs.filmstripRatio === "number"
        ? clampRatio(prefs.filmstripRatio)
        : state.filmstripRatio,
  };
}
