import { describe, it, expect, vi, afterEach } from "vitest";
import { act, render, renderHook, screen } from "@testing-library/react";
import { FakeMeetingProvider, fakeStore, getFakeScenario, useFakeContext, useFakeState } from "./context";

describe("FakeMeetingProvider", () => {
  afterEach(() => {
    delete window.__jpcMeetFake;
  });

  it("reads the scenario from the URL and installs the window controls", () => {
    window.history.replaceState(null, "", "/?fake=crowd");
    const { result } = renderHook(() => useFakeContext(), { wrapper: FakeMeetingProvider });
    expect(result.current.scenario).toBe("crowd");
    expect(result.current.store).toBe(fakeStore);
    expect(window.__jpcMeetFake?.scenario).toBe("crowd");
  });

  it("defaults to the pair scenario", () => {
    const { result } = renderHook(() => useFakeContext(), { wrapper: FakeMeetingProvider });
    expect(result.current.scenario).toBe("pair");
  });

  it("renders its children", () => {
    render(
      <FakeMeetingProvider>
        <span>inside</span>
      </FakeMeetingProvider>,
    );
    expect(screen.getByText("inside")).toBeInTheDocument();
  });
});

describe("useFakeContext", () => {
  it("throws when used outside the provider", () => {
    // React logs the uncaught render error; keep the test output clean.
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => renderHook(() => useFakeContext())).toThrow(
      "useFakeContext must be used within FakeMeetingProvider",
    );
    quiet.mockRestore();
  });
});

describe("useFakeState", () => {
  it("re-renders with the latest store snapshot", () => {
    const { result } = renderHook(() => useFakeState(), { wrapper: FakeMeetingProvider });
    expect(result.current.connection).toBe("idle");
    act(() => fakeStore.connect("m", "Me"));
    expect(result.current.connection).toBe("connecting");
    expect(result.current.localName).toBe("Me");
  });
});

describe("getFakeScenario", () => {
  afterEach(() => {
    delete window.__jpcMeetFake;
  });

  it("falls back to the URL until a provider has booted", async () => {
    vi.resetModules();
    const fresh = await import("./context");
    window.history.replaceState(null, "", "/?fake=nocaptions");
    expect(fresh.getFakeScenario()).toBe("nocaptions");
    window.history.replaceState(null, "", "/");
    expect(fresh.getFakeScenario()).toBe("pair");
  });

  it("remembers the scenario the provider booted with even after the URL changes", () => {
    window.history.replaceState(null, "", "/?fake=nocaptions");
    renderHook(() => useFakeContext(), { wrapper: FakeMeetingProvider });
    window.history.replaceState(null, "", "/");
    expect(getFakeScenario()).toBe("nocaptions");
  });
});
