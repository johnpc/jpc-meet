import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import * as chime from "./index";

vi.mock("aws-amplify", () => ({ Amplify: { configure: vi.fn() } }));
vi.mock("aws-amplify/api", () => ({ generateClient: vi.fn() }));
vi.mock("aws-amplify/storage", () => ({ getUrl: vi.fn() }));

vi.mock("amazon-chime-sdk-component-library-react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("amazon-chime-sdk-component-library-react")>();
  return {
    ...actual,
    MeetingProvider: ({ children }: { children: ReactNode }): JSX.Element => (
      <div data-testid="chime-meeting-provider">{children}</div>
    ),
    FeaturedVideoTileProvider: ({ children }: { children: ReactNode }): JSX.Element => (
      <div data-testid="chime-featured-provider">{children}</div>
    ),
  };
});

describe("chime meeting sdk entry point", () => {
  it("is the real implementation", () => {
    expect(chime.isFake).toBe(false);
    expect(chime.sdk.isFake).toBe(false);
  });

  it("MeetingProvider nests Chime's meeting and featured-tile providers around the app", () => {
    render(
      <chime.MeetingProvider>
        <span>app</span>
      </chime.MeetingProvider>,
    );
    const outer = screen.getByTestId("chime-meeting-provider");
    const inner = screen.getByTestId("chime-featured-provider");
    expect(outer).toContainElement(inner);
    expect(inner).toHaveTextContent("app");
  });

  it("exposes every member of the shared contract", () => {
    const keys: Array<keyof typeof chime.sdk> = [
      "configure",
      "isFake",
      "MeetingProvider",
      "useMeetingSession",
      "useConnectionStatus",
      "useLocalVideo",
      "useLocalMute",
      "useRemoteVideoTiles",
      "useRoster",
      "useAttendeeStatus",
      "useContentShare",
      "useDataMessaging",
      "useTranscription",
      "useSpeaking",
      "backend",
      "LocalVideo",
      "RemoteVideo",
      "ContentShare",
      "AudioInputControl",
      "VideoInputControl",
      "AudioOutputControl",
      "MicrophoneActivity",
    ];
    for (const key of keys) {
      expect(chime.sdk[key], key).toBeDefined();
    }
    expect(chime.sdk.backend).toBe(chime.backend);
    expect(chime.sdk.useDataMessaging).toBe(chime.useDataMessaging);
    expect(chime.sdk.MeetingProvider).toBe(chime.MeetingProvider);
  });
});
