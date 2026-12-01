import { afterEach, describe, expect, it, vi } from "vitest";
import { installMemoryLocalStorage } from "../../test/storage";
import { LAYOUT_PREFS_KEY, loadLayoutPrefs, saveLayoutPrefs } from "./layoutStorage";

const storage = installMemoryLocalStorage();

describe("loadLayoutPrefs", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns null when nothing has been saved", () => {
    expect(loadLayoutPrefs()).toBeNull();
  });

  it("parses previously saved preferences from localStorage by default", () => {
    storage.current.setItem(LAYOUT_PREFS_KEY, JSON.stringify({ tileSize: "small", filmstripRatio: 0.3 }));
    expect(loadLayoutPrefs()).toEqual({ tileSize: "small", filmstripRatio: 0.3 });
  });

  it("returns null for corrupt JSON instead of throwing", () => {
    storage.current.setItem(LAYOUT_PREFS_KEY, "{not json");
    expect(loadLayoutPrefs()).toBeNull();
  });

  it("returns null when storage is unavailable or throws", () => {
    expect(loadLayoutPrefs(null)).toBeNull();
    const throwing = {
      getItem: (): string | null => {
        throw new Error("blocked");
      },
    };
    expect(loadLayoutPrefs(throwing)).toBeNull();
  });

  it("treats a localStorage that throws on access as unavailable", () => {
    vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new Error("SecurityError");
    });
    expect(loadLayoutPrefs()).toBeNull();
  });

  it("treats a missing window (non-browser) as no storage", () => {
    vi.stubGlobal("window", undefined);
    expect(loadLayoutPrefs()).toBeNull();
  });
});

describe("saveLayoutPrefs", () => {
  it("writes the preferences as JSON to localStorage by default", () => {
    saveLayoutPrefs({ tileSize: "large", filmstripRatio: 0.2 });
    expect(JSON.parse(storage.current.getItem(LAYOUT_PREFS_KEY) ?? "")).toEqual({ tileSize: "large", filmstripRatio: 0.2 });
  });

  it("silently ignores unavailable or failing storage", () => {
    expect(() => saveLayoutPrefs({ tileSize: "fit", filmstripRatio: 0.2 }, null)).not.toThrow();
    const throwing = {
      setItem: (): void => {
        throw new Error("quota");
      },
    };
    expect(() => saveLayoutPrefs({ tileSize: "fit", filmstripRatio: 0.2 }, throwing)).not.toThrow();
  });
});
