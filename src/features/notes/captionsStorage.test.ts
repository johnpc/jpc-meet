import { describe, expect, it } from "vitest";
import { installMemoryLocalStorage } from "../../test/storage";
import {
  CAPTIONS_VISIBLE_KEY,
  loadCaptionsVisible,
  saveCaptionsVisible,
} from "./captionsStorage";

const storage = installMemoryLocalStorage();

describe("captions visibility preference", () => {
  it("is off until the user shows captions", () => {
    expect(loadCaptionsVisible()).toBe(false);
    saveCaptionsVisible(true);
    expect(storage.current.getItem(CAPTIONS_VISIBLE_KEY)).toBe("1");
    expect(loadCaptionsVisible()).toBe(true);
    saveCaptionsVisible(false);
    expect(loadCaptionsVisible()).toBe(false);
  });

  it("is best-effort when storage is missing or throws", () => {
    expect(loadCaptionsVisible(null)).toBe(false);
    expect(() => saveCaptionsVisible(true, null)).not.toThrow();
    const throwing = {
      getItem: (): string | null => {
        throw new Error("blocked");
      },
      setItem: (): void => {
        throw new Error("blocked");
      },
    };
    expect(loadCaptionsVisible(throwing)).toBe(false);
    expect(() => saveCaptionsVisible(true, throwing)).not.toThrow();
  });
});
