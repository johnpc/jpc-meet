export const RECENT_MEETINGS_KEY = "jpc-meet.recent-meetings";
export const MAX_RECENT_MEETINGS = 8;

export interface RecentMeeting {
  pin: string;
  /** Epoch ms of the most recent successful join. */
  joinedAt: number;
}

type ReadableStorage = Pick<Storage, "getItem">;
type WritableStorage = Pick<Storage, "getItem" | "setItem">;

function safeStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function isRecent(value: unknown): value is RecentMeeting {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.pin === "string" &&
    v.pin.length > 0 &&
    typeof v.joinedAt === "number"
  );
}

/** Most recently joined first. Corrupt or missing storage reads as empty. */
export function loadRecentMeetings(
  storage: ReadableStorage | null = safeStorage(),
): RecentMeeting[] {
  try {
    const raw = storage?.getItem(RECENT_MEETINGS_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isRecent).sort((a, b) => b.joinedAt - a.joinedAt);
  } catch {
    return [];
  }
}

function persist(
  list: RecentMeeting[],
  storage: WritableStorage | null,
): RecentMeeting[] {
  try {
    storage?.setItem(RECENT_MEETINGS_KEY, JSON.stringify(list));
  } catch {
    // Private mode / quota: recents are best-effort.
  }
  return list;
}

/** Moves (or adds) `pin` to the top of the list and trims to MAX_RECENT_MEETINGS. */
export function rememberMeeting(
  pin: string,
  storage: WritableStorage | null = safeStorage(),
  now: number = Date.now(),
): RecentMeeting[] {
  const rest = loadRecentMeetings(storage).filter((m) => m.pin !== pin);
  return persist(
    [{ pin, joinedAt: now }, ...rest].slice(0, MAX_RECENT_MEETINGS),
    storage,
  );
}

export function forgetMeeting(
  pin: string,
  storage: WritableStorage | null = safeStorage(),
): RecentMeeting[] {
  return persist(
    loadRecentMeetings(storage).filter((m) => m.pin !== pin),
    storage,
  );
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** "just now", "5 min ago", "3 h ago", "yesterday", "4 days ago", or a short date. */
export function describeJoinedAt(
  joinedAt: number,
  now: number = Date.now(),
): string {
  const age = Math.max(0, now - joinedAt);
  if (age < MINUTE) return "just now";
  if (age < HOUR) return `${Math.floor(age / MINUTE)} min ago`;
  if (age < DAY) return `${Math.floor(age / HOUR)} h ago`;
  const days = Math.floor(age / DAY);
  if (days === 1) return "yesterday";
  if (days < 14) return `${days} days ago`;
  return new Date(joinedAt).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}
