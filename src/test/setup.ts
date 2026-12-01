import "@testing-library/jest-dom/vitest";
import { beforeEach } from "vitest";
import { fakeStore } from "../sdk/fake/context";
import { renameCalls } from "./meeting";

Element.prototype.scrollIntoView = () => {};

if (typeof window !== "undefined") {
  window.HTMLCanvasElement.prototype.getContext = (() => null) as unknown as typeof HTMLCanvasElement.prototype.getContext;
}

beforeEach(() => {
  fakeStore.reset();
  renameCalls.length = 0;
  window.localStorage?.clear?.();
  window.history?.replaceState?.(null, "", "/");
});
