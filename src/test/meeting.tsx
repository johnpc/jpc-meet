import {
  act,
  render,
  type RenderOptions,
  type RenderResult,
} from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { ThemeProvider } from "styled-components";
import { lightTheme } from "amazon-chime-sdk-component-library-react";
import { MeetingProvider } from "@meeting-sdk";
import { fakeStore } from "../sdk/fake/context";
import { PEOPLE } from "../sdk/fake/scenario";
import { AttendeeNamesProvider } from "../context/AttendeeNamesContext";
import { ChatProvider } from "../context/ChatContext";
import { LayoutProvider } from "../features/layout/LayoutContext";
import { PanelsProvider } from "../features/panels/PanelsContext";
import { RenameProvider } from "../features/rename/RenameContext";
import { NotesProvider } from "../features/notes/NotesProvider";
import { SpeakingProvider } from "../features/speaking/SpeakingContext";

/**
 * Unit-test helpers for the fake meeting SDK (vitest aliases `@meeting-sdk`
 * to the fake). Every test starts from a reset store (see setup.ts).
 */
export { fakeStore, PEOPLE };

export interface ConnectOptions {
  meetingId?: string;
  localName?: string;
  /** Remote attendees to seed; `true` = camera on. */
  remotes?: Array<{ name: string; video?: boolean }>;
}

/** Puts the fake store straight into the connected state. */
export function connectFakeMeeting(options: ConnectOptions = {}): string[] {
  fakeStore.connect(
    options.meetingId ?? "fake-meeting-test",
    options.localName ?? "Test User",
  );
  fakeStore.markConnected();
  return (options.remotes ?? [{ name: PEOPLE[0], video: true }]).map((r) =>
    fakeStore.addAttendee(r.name, r.video ?? true),
  );
}

/** Full provider stack as mounted by App's MeetingView. */
/** Rename calls made through the test provider stack land here (reset per test). */
export const renameCalls: string[] = [];

export function MeetingProviders({
  children,
  senderName = "Test User",
}: {
  children: ReactNode;
  senderName?: string;
}): JSX.Element {
  return (
    <ThemeProvider theme={lightTheme}>
      <MeetingProvider>
        <AttendeeNamesProvider>
          <RenameProvider
            name={senderName}
            onRename={(n) => renameCalls.push(n)}
          >
            <PanelsProvider>
              <ChatProvider senderName={senderName}>
                <LayoutProvider>
                  <SpeakingProvider>
                    <NotesProvider meetingName="fake-meeting-test">
                      {children}
                    </NotesProvider>
                  </SpeakingProvider>
                </LayoutProvider>
              </ChatProvider>
            </PanelsProvider>
          </RenameProvider>
        </AttendeeNamesProvider>
      </MeetingProvider>
    </ThemeProvider>
  );
}

export function renderInMeeting(
  ui: ReactElement,
  options?: Omit<RenderOptions, "wrapper">,
): RenderResult {
  return render(ui, { wrapper: MeetingProviders, ...options });
}

/**
 * `renderInMeeting`, then lets NotesProvider's mount-time lookup of earlier notes
 * resolve, so that state update lands inside act and tests start from a settled tree.
 */
export async function renderInMeetingSettled(
  ui: ReactElement,
  options?: Omit<RenderOptions, "wrapper">,
): Promise<RenderResult> {
  const result = renderInMeeting(ui, options);
  await act(async () => {});
  return result;
}
