import { afterEach, beforeEach, vi } from "vitest";

/** In-memory Storage; jsdom's localStorage getter yields undefined under vitest's global proxy. */
export function memoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (key) => map.get(key) ?? null,
    key: (index) => Array.from(map.keys())[index] ?? null,
    removeItem: (key) => {
      map.delete(key);
    },
    setItem: (key, value) => {
      map.set(key, String(value));
    },
  };
}

/** Makes `window.localStorage` resolve to a fresh in-memory store for every test in the file. */
export function installMemoryLocalStorage(): { current: Storage } {
  const ref = { current: memoryStorage() };
  let spy: ReturnType<typeof vi.spyOn> | null = null;
  beforeEach(() => {
    ref.current = memoryStorage();
    spy = vi.spyOn(window, "localStorage", "get").mockImplementation(() => ref.current);
  });
  afterEach(() => {
    spy?.mockRestore();
    spy = null;
  });
  return ref;
}
