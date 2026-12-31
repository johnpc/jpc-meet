import { test as base, createBdd } from "playwright-bdd";
import type { Page } from "@playwright/test";

type Connection =
  | "connected"
  | "reconnecting"
  | "ended"
  | "failed"
  | "joined-elsewhere";

/**
 * `fake` wraps `window.__jpcMeetFake` (installed by src/sdk/fake/controls.ts)
 * so steps can drive the meeting deterministically: add people, start a
 * remote share, end the meeting, inject peer data messages.
 */
export interface FakeDriver {
  addAttendee: (name: string, video?: boolean) => Promise<string>;
  removeAttendee: (id: string) => Promise<void>;
  setAttendeeVideo: (id: string, enabled: boolean) => Promise<void>;
  startRemoteShare: (attendeeId: string) => Promise<void>;
  stopRemoteShare: () => Promise<void>;
  setDenyShare: (deny: boolean) => Promise<void>;
  setConnection: (status: Connection) => Promise<void>;
  endMeeting: () => Promise<void>;
  receive: (topic: string, payload: unknown) => Promise<void>;
  /** One raw microphone-activity update, as Chime's volume indicator would send. */
  setSpeaking: (attendeeId: string, speaking: boolean) => Promise<void>;
  attendeeIdByName: (name: string) => Promise<string>;
}

function fakeDriver(page: Page): FakeDriver {
  return {
    addAttendee: (name, video = true) =>
      page.evaluate(([n, v]) => window.__jpcMeetFake!.addAttendee(n, v), [
        name,
        video,
      ] as const),
    removeAttendee: (id) =>
      page.evaluate((i) => window.__jpcMeetFake!.removeAttendee(i), id),
    setAttendeeVideo: (id, enabled) =>
      page.evaluate(([i, e]) => window.__jpcMeetFake!.setAttendeeVideo(i, e), [
        id,
        enabled,
      ] as const),
    startRemoteShare: (id) =>
      page.evaluate((i) => window.__jpcMeetFake!.startRemoteShare(i), id),
    stopRemoteShare: () =>
      page.evaluate(() => window.__jpcMeetFake!.stopRemoteShare()),
    setDenyShare: (deny) =>
      page.evaluate((d) => window.__jpcMeetFake!.setDenyShare(d), deny),
    setConnection: (status) =>
      page.evaluate((s) => window.__jpcMeetFake!.setConnection(s), status),
    endMeeting: () => page.evaluate(() => window.__jpcMeetFake!.endMeeting()),
    receive: (topic, payload) =>
      page.evaluate(([t, p]) => window.__jpcMeetFake!.receive(t, p), [
        topic,
        JSON.stringify(payload),
      ] as const),
    setSpeaking: (id, speaking) =>
      page.evaluate(([i, s]) => window.__jpcMeetFake!.setSpeaking(i, s), [
        id,
        speaking,
      ] as const),
    attendeeIdByName: (name) =>
      page.evaluate((n) => {
        const a = window
          .__jpcMeetFake!.state()
          .attendees.find((x) => x.name === n);
        if (!a) throw new Error(`no attendee named ${n}`);
        return a.id;
      }, name),
  };
}

export const test = base.extend<{ fake: FakeDriver }>({
  fake: async ({ page }, provide) => {
    await provide(fakeDriver(page));
  },
});

export const { Given, When, Then } = createBdd(test);
