import type { LayoutPrefs } from "./layoutMachine";

export const LAYOUT_PREFS_KEY = "jpc-meet.layout";

export function loadLayoutPrefs(storage: Pick<Storage, "getItem"> | null = safeStorage()): Partial<LayoutPrefs> | null {
  try {
    const raw = storage?.getItem(LAYOUT_PREFS_KEY);
    return raw ? (JSON.parse(raw) as Partial<LayoutPrefs>) : null;
  } catch {
    return null;
  }
}

export function saveLayoutPrefs(prefs: LayoutPrefs, storage: Pick<Storage, "setItem"> | null = safeStorage()): void {
  try {
    storage?.setItem(LAYOUT_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Storage may be unavailable (private mode); preferences are best-effort.
  }
}

function safeStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}
