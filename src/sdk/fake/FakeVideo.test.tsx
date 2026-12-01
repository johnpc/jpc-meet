import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { FakeVideo, drawCameraFrame, drawContentFrame } from "./FakeVideo";

interface MockContext {
  ctx: CanvasRenderingContext2D;
  calls: {
    fillRect: ReturnType<typeof vi.fn>;
    fillText: ReturnType<typeof vi.fn>;
    arc: ReturnType<typeof vi.fn>;
    ellipse: ReturnType<typeof vi.fn>;
    addColorStop: ReturnType<typeof vi.fn>;
  };
}

/** A typed stand-in for the 2D canvas context: every drawing call is a spy. */
function mockContext(): MockContext {
  const calls = {
    fillRect: vi.fn(),
    fillText: vi.fn(),
    arc: vi.fn(),
    ellipse: vi.fn(),
    addColorStop: vi.fn(),
  };
  const gradient: Pick<CanvasGradient, "addColorStop"> = { addColorStop: calls.addColorStop };
  const partial: Partial<CanvasRenderingContext2D> = {
    createLinearGradient: () => gradient as CanvasGradient,
    fillRect: calls.fillRect,
    fillText: calls.fillText,
    arc: calls.arc,
    ellipse: calls.ellipse,
    beginPath: vi.fn(),
    fill: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    closePath: vi.fn(),
    fillStyle: "",
    font: "",
    textAlign: "left",
    textBaseline: "alphabetic",
  };
  return { ctx: partial as CanvasRenderingContext2D, calls };
}

describe("drawCameraFrame", () => {
  it("paints a gradient background, an avatar and the person's initials", () => {
    const { ctx, calls } = mockContext();
    drawCameraFrame(ctx, 320, 180, "Ada Lovelace", 120, 1000);
    expect(calls.addColorStop).toHaveBeenCalledTimes(2);
    expect(calls.fillRect).toHaveBeenCalledWith(0, 0, 320, 180);
    expect(calls.arc).toHaveBeenCalledTimes(1);
    expect(calls.ellipse).toHaveBeenCalledTimes(1);
    expect(calls.fillText).toHaveBeenCalledWith("AL", 160, expect.any(Number));
  });

  it("uses at most two initials and copes with a single word or empty label", () => {
    const { ctx, calls } = mockContext();
    drawCameraFrame(ctx, 320, 180, "Margaret Hamilton Smith", 0, 0);
    expect(calls.fillText).toHaveBeenLastCalledWith("MH", expect.any(Number), expect.any(Number));
    drawCameraFrame(ctx, 320, 180, "ada", 0, 0);
    expect(calls.fillText).toHaveBeenLastCalledWith("A", expect.any(Number), expect.any(Number));
    drawCameraFrame(ctx, 320, 180, "", 0, 0);
    expect(calls.fillText).toHaveBeenLastCalledWith("", expect.any(Number), expect.any(Number));
  });
});

describe("drawContentFrame", () => {
  it("paints a slide deck, a bar chart, a cursor and the slide counter", () => {
    const { ctx, calls } = mockContext();
    drawContentFrame(ctx, 640, 360, 4500, false);
    // background + 4 slide rows + chart panel + 5 bars
    expect(calls.fillRect).toHaveBeenCalledTimes(11);
    expect(calls.fillText).toHaveBeenCalledWith("Q4 Roadmap — shared screen", expect.any(Number), expect.any(Number));
    expect(calls.fillText).toHaveBeenLastCalledWith("slide 2 / 3", expect.any(Number), expect.any(Number));
  });

  it("shows PAUSED instead of the slide counter when paused", () => {
    const { ctx, calls } = mockContext();
    drawContentFrame(ctx, 640, 360, 0, true);
    expect(calls.fillText).toHaveBeenLastCalledWith("PAUSED", expect.any(Number), expect.any(Number));
  });
});

describe("FakeVideo", () => {
  let rafCallbacks: FrameRequestCallback[];
  let cancelled: number[];
  const originalGetContext = HTMLCanvasElement.prototype.getContext;

  beforeEach(() => {
    rafCallbacks = [];
    cancelled = [];
    // rAF timestamps and performance.now() share one clock in a browser; pin the
    // clock origin so the synthetic frame times below are the elapsed time.
    vi.spyOn(performance, "now").mockReturnValue(0);
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      rafCallbacks.push(cb);
      return rafCallbacks.length;
    });
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation((id) => {
      cancelled.push(id);
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    HTMLCanvasElement.prototype.getContext = originalGetContext;
  });

  function stubContext(): MockContext {
    const mock = mockContext();
    HTMLCanvasElement.prototype.getContext = (() => mock.ctx) as unknown as typeof HTMLCanvasElement.prototype.getContext;
    return mock;
  }

  it("renders an accessible canvas describing the tile", () => {
    render(<FakeVideo label="Ada" seed="attendee-1" kind="camera" />);
    const canvas = screen.getByTestId("fake-video");
    expect(canvas).toHaveAttribute("aria-label", "Ada video");
    expect(canvas).toHaveClass("tile-video", "fake-video");
    expect(canvas).not.toHaveClass("tile-video--contain");
  });

  it("marks shared-screen tiles so they letterbox instead of crop", () => {
    render(<FakeVideo label="Shared screen" seed="content" kind="content" />);
    const canvas = screen.getByTestId("fake-video");
    expect(canvas).toHaveAttribute("aria-label", "Shared screen shared screen");
    expect(canvas).toHaveClass("tile-video--contain");
  });

  it("does not animate when the canvas has no 2D context", () => {
    render(<FakeVideo label="Ada" seed="a" kind="camera" />);
    expect(rafCallbacks).toHaveLength(0);
  });

  it("throttles to ~12 fps, sizes the canvas once and draws camera frames", () => {
    const { calls } = stubContext();
    render(<FakeVideo label="Ada Lovelace" seed="a" kind="camera" />);
    const canvas = screen.getByTestId<HTMLCanvasElement>("fake-video");
    expect(rafCallbacks).toHaveLength(1);

    // First frame arrives too soon after the (zero) last frame: skipped.
    rafCallbacks[0](40);
    expect(calls.fillText).not.toHaveBeenCalled();
    expect(rafCallbacks).toHaveLength(2);

    rafCallbacks[1](100);
    expect(calls.fillText).toHaveBeenCalledTimes(1);
    expect(canvas.width).toBe(320);
    expect(canvas.height).toBe(180);

    // Same size on the next frame: no resize, but another draw.
    rafCallbacks[2](200);
    expect(calls.fillText).toHaveBeenCalledTimes(2);
    expect(calls.fillText).toHaveBeenLastCalledWith("AL", expect.any(Number), expect.any(Number));
  });

  it("draws content frames and freezes time while paused", () => {
    const { calls } = stubContext();
    render(<FakeVideo label="Shared screen" seed="content" kind="content" paused />);
    rafCallbacks[0](5000);
    expect(calls.fillText).toHaveBeenLastCalledWith("PAUSED", expect.any(Number), expect.any(Number));
  });

  it("draws live content frames when not paused, advancing the slide over time", () => {
    const { calls } = stubContext();
    render(<FakeVideo label="Shared screen" seed="content" kind="content" />);
    rafCallbacks[0](100);
    expect(calls.fillText).toHaveBeenLastCalledWith("slide 1 / 3", expect.any(Number), expect.any(Number));
    rafCallbacks[1](4500);
    expect(calls.fillText).toHaveBeenLastCalledWith("slide 2 / 3", expect.any(Number), expect.any(Number));
  });

  it("cancels the animation loop on unmount", () => {
    stubContext();
    const { unmount } = render(<FakeVideo label="Ada" seed="a" kind="camera" />);
    rafCallbacks[0](100);
    unmount();
    expect(cancelled).toEqual([2]);
  });
});
