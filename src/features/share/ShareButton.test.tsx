import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "styled-components";
import { lightTheme } from "amazon-chime-sdk-component-library-react";
import { ShareButton } from "./ShareButton";
import type { UseScreenShareResult } from "./useScreenShare";

function makeShare(overrides: Partial<UseScreenShareResult> = {}): UseScreenShareResult {
  return {
    status: { kind: "idle" },
    notice: null,
    supported: true,
    label: "Share screen",
    toggle: vi.fn(async () => {}),
    togglePause: vi.fn(),
    dismissNotice: vi.fn(),
    ...overrides,
  };
}

function renderButton(share: UseScreenShareResult): HTMLElement {
  render(
    <ThemeProvider theme={lightTheme}>
      <ShareButton share={share} />
    </ThemeProvider>,
  );
  return screen.getByTestId("share-button");
}

describe("ShareButton", () => {
  it("shows the machine's label and is not pressed while idle", () => {
    const item = renderButton(makeShare());
    expect(screen.getByRole("button", { name: "Share screen" })).toBeInTheDocument();
    expect(item).toHaveAttribute("aria-pressed", "false");
    expect(item).toHaveAttribute("aria-disabled", "false");
  });

  it("is pressed while you are sharing", () => {
    const item = renderButton(makeShare({ status: { kind: "local", paused: false }, label: "Stop sharing" }));
    expect(screen.getByRole("button", { name: "Stop sharing" })).toBeInTheDocument();
    expect(item).toHaveAttribute("aria-pressed", "true");
  });

  it("is marked disabled for assistive tech when sharing is unsupported", () => {
    const item = renderButton(makeShare({ supported: false, label: "Share unavailable" }));
    expect(screen.getByRole("button", { name: "Share unavailable" })).toBeInTheDocument();
    expect(item).toHaveAttribute("aria-disabled", "true");
  });

  it("toggles the share when clicked", () => {
    const share = makeShare();
    renderButton(share);
    fireEvent.click(screen.getByRole("button", { name: "Share screen" }));
    expect(share.toggle).toHaveBeenCalledTimes(1);
  });
});
