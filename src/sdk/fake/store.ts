import type {
  AttendeeStatus,
  ConnectionStatus,
  DataMessageHandler,
  Roster,
  SpeakingLevel,
  TranscriptionEvent,
} from "../contract";

export interface FakeTile {
  tileId: number;
  attendeeId: string;
  isContent: boolean;
}

export interface FakeAttendee {
  id: string;
  name: string;
  status: AttendeeStatus;
}

export interface FakeContentShare {
  tileId: number;
  attendeeId: string;
  paused: boolean;
}

export interface FakeState {
  connection: ConnectionStatus;
  meetingId: string | null;
  localAttendeeId: string;
  localName: string;
  attendees: FakeAttendee[];
  tiles: FakeTile[];
  localVideoEnabled: boolean;
  localMuted: boolean;
  audioOn: boolean;
  contentShare: FakeContentShare | null;
  localShareLoading: boolean;
  /** When true, toggling local share rejects with NotAllowedError. */
  denyShare: boolean;
  /** Live transcription is on for the meeting (everyone sees captions). */
  transcribing: boolean;
  /** Notes previously generated for this meeting (fake persistence). */
  savedNotes: string | null;
}

export const LOCAL_ATTENDEE_ID = "attendee-local";

export function initialFakeState(): FakeState {
  return {
    connection: "idle",
    meetingId: null,
    localAttendeeId: LOCAL_ATTENDEE_ID,
    localName: "You",
    attendees: [],
    tiles: [],
    localVideoEnabled: false,
    localMuted: false,
    audioOn: true,
    contentShare: null,
    localShareLoading: false,
    denyShare: false,
    transcribing: false,
    savedNotes: null,
  };
}

type Listener = () => void;

/**
 * Deterministic in-memory meeting. Every mutation is synchronous and
 * publishes a new immutable snapshot, so React (via useSyncExternalStore)
 * and Playwright (via window.__jpcMeetFake) see identical state.
 */
export class FakeMeetingStore {
  private state: FakeState = initialFakeState();
  private listeners = new Set<Listener>();
  private topics = new Map<string, DataMessageHandler>();
  private transcriptHandlers = new Set<(event: TranscriptionEvent) => void>();
  private speakingHandlers = new Map<
    string,
    Set<(level: SpeakingLevel) => void>
  >();
  private nextTileId = 1;
  private nextAttendee = 1;
  private nextResult = 1;

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = (): FakeState => this.state;

  private set(patch: Partial<FakeState>): void {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((l) => l());
  }

  reset(): void {
    this.state = initialFakeState();
    this.topics.clear();
    this.transcriptHandlers.clear();
    this.speakingHandlers.clear();
    this.nextTileId = 1;
    this.nextAttendee = 1;
    this.nextResult = 1;
    this.listeners.forEach((l) => l());
  }

  // ---- connection -------------------------------------------------------

  connect(meetingId: string, localName: string): void {
    this.set({ connection: "connecting", meetingId, localName });
  }

  markConnected(): void {
    this.set({ connection: "connected" });
  }

  setConnection(connection: ConnectionStatus): void {
    this.set({ connection });
  }

  leave(): void {
    this.set({
      ...initialFakeState(),
      connection: "left",
      denyShare: this.state.denyShare,
    });
  }

  endMeeting(): void {
    this.set({
      connection: "ended",
      attendees: [],
      tiles: [],
      contentShare: null,
    });
  }

  // ---- roster / tiles --------------------------------------------------

  addAttendee(name: string, video = true): string {
    const id = `attendee-${this.nextAttendee++}`;
    const attendee: FakeAttendee = {
      id,
      name,
      status: { muted: false, videoEnabled: video, sharingContent: false },
    };
    const tiles = video
      ? [...this.state.tiles, this.newTile(id, false)]
      : this.state.tiles;
    this.set({ attendees: [...this.state.attendees, attendee], tiles });
    return id;
  }

  removeAttendee(id: string): void {
    const share =
      this.state.contentShare?.attendeeId === id
        ? null
        : this.state.contentShare;
    this.set({
      attendees: this.state.attendees.filter((a) => a.id !== id),
      tiles: this.state.tiles.filter((t) => t.attendeeId !== id),
      contentShare: share,
    });
  }

  setAttendeeVideo(id: string, enabled: boolean): void {
    const hasTile = this.state.tiles.some(
      (t) => t.attendeeId === id && !t.isContent,
    );
    let tiles = this.state.tiles;
    if (enabled && !hasTile) tiles = [...tiles, this.newTile(id, false)];
    if (!enabled)
      tiles = tiles.filter((t) => t.attendeeId !== id || t.isContent);
    this.set({
      tiles,
      attendees: this.patchStatus(id, { videoEnabled: enabled }),
    });
  }

  setAttendeeMuted(id: string, muted: boolean): void {
    this.set({ attendees: this.patchStatus(id, { muted }) });
    if (muted) this.emitSpeaking(id, "muted");
  }

  private patchStatus(
    id: string,
    patch: Partial<AttendeeStatus>,
  ): FakeAttendee[] {
    return this.state.attendees.map((a) =>
      a.id === id ? { ...a, status: { ...a.status, ...patch } } : a,
    );
  }

  private newTile(attendeeId: string, isContent: boolean): FakeTile {
    return { tileId: this.nextTileId++, attendeeId, isContent };
  }

  roster(): Roster {
    const roster: Roster = {};
    if (
      this.state.connection === "connected" ||
      this.state.connection === "reconnecting"
    ) {
      roster[this.state.localAttendeeId] = {
        chimeAttendeeId: this.state.localAttendeeId,
        externalUserId: `${this.state.localName}#local`,
        name: this.state.localName,
      };
    }
    for (const a of this.state.attendees) {
      roster[a.id] = {
        chimeAttendeeId: a.id,
        externalUserId: `${a.name}#${a.id}`,
        name: a.name,
      };
    }
    return roster;
  }

  // ---- local media -----------------------------------------------------

  toggleLocalVideo(): void {
    this.set({ localVideoEnabled: !this.state.localVideoEnabled });
  }

  toggleLocalMute(): void {
    this.setLocalMuted(!this.state.localMuted);
  }

  setLocalMuted(muted: boolean): void {
    this.set({ localMuted: muted });
    if (muted) this.emitSpeaking(this.state.localAttendeeId, "muted");
  }

  toggleAudio(): void {
    this.set({ audioOn: !this.state.audioOn });
  }

  // ---- content share ---------------------------------------------------

  setDenyShare(deny: boolean): void {
    this.set({ denyShare: deny });
  }

  startRemoteShare(attendeeId: string): void {
    this.set({
      contentShare: { tileId: this.nextTileId++, attendeeId, paused: false },
      attendees: this.patchStatus(attendeeId, { sharingContent: true }),
    });
  }

  stopRemoteShare(): void {
    const sharer = this.state.contentShare?.attendeeId;
    this.set({
      contentShare: null,
      attendees: sharer
        ? this.patchStatus(sharer, { sharingContent: false })
        : this.state.attendees,
    });
  }

  async toggleLocalShare(): Promise<void> {
    if (this.isLocalSharing() || this.state.localShareLoading) {
      this.set({ contentShare: null, localShareLoading: false });
      return;
    }
    if (this.state.denyShare) {
      const err = new Error("Permission denied");
      err.name = "NotAllowedError";
      throw err;
    }
    this.set({ localShareLoading: true });
    await new Promise((r) => setTimeout(r, 150));
    if (!this.state.localShareLoading) return;
    this.set({
      localShareLoading: false,
      contentShare: {
        tileId: this.nextTileId++,
        attendeeId: this.state.localAttendeeId,
        paused: false,
      },
    });
  }

  togglePauseLocalShare(): void {
    const share = this.state.contentShare;
    if (!share || !this.isLocalSharing()) return;
    this.set({ contentShare: { ...share, paused: !share.paused } });
  }

  isLocalSharing(): boolean {
    return this.state.contentShare?.attendeeId === this.state.localAttendeeId;
  }

  // ---- live transcription ----------------------------------------------

  subscribeTranscription(
    handler: (event: TranscriptionEvent) => void,
  ): () => void {
    this.transcriptHandlers.add(handler);
    return () => this.transcriptHandlers.delete(handler);
  }

  private emitTranscription(event: TranscriptionEvent): void {
    this.transcriptHandlers.forEach((h) => h(event));
  }

  /** Meeting-wide transcription status, as Chime would broadcast it to every client. */
  setTranscribing(on: boolean): void {
    this.set({ transcribing: on });
    this.emitTranscription({ kind: "status", on });
  }

  /**
   * Simulate an attendee saying something: a partial result with the first half
   * of the sentence, then the final result with the full text.
   */
  speak(attendeeId: string, text: string, startMs = 0): string {
    const resultId = `result-${this.nextResult++}`;
    const words = text.split(" ");
    const partial = words
      .slice(0, Math.max(1, Math.ceil(words.length / 2)))
      .join(" ");
    const base = { resultId, attendeeId, startMs };
    this.emitTranscription({
      kind: "segment",
      segment: {
        ...base,
        text: partial,
        isPartial: true,
        endMs: startMs + 800,
      },
    });
    this.emitTranscription({
      kind: "segment",
      segment: { ...base, text, isPartial: false, endMs: startMs + 1600 },
    });
    return resultId;
  }

  // ---- microphone activity ---------------------------------------------

  subscribeSpeaking(
    attendeeId: string,
    handler: (level: SpeakingLevel) => void,
  ): () => void {
    const handlers = this.speakingHandlers.get(attendeeId) ?? new Set();
    handlers.add(handler);
    this.speakingHandlers.set(attendeeId, handlers);
    return () => {
      handlers.delete(handler);
    };
  }

  private emitSpeaking(attendeeId: string, level: SpeakingLevel): void {
    this.speakingHandlers.get(attendeeId)?.forEach((h) => h(level));
  }

  isMuted(attendeeId: string): boolean {
    if (attendeeId === this.state.localAttendeeId) return this.state.localMuted;
    return (
      this.state.attendees.find((a) => a.id === attendeeId)?.status.muted ??
      false
    );
  }

  /**
   * One raw volume update, as Chime would deliver it: "speaking" while the
   * attendee makes sound, "quiet" between words. A muted attendee only ever
   * reports "muted", so they never light up.
   */
  setSpeaking(attendeeId: string, speaking: boolean): void {
    if (this.isMuted(attendeeId)) return this.emitSpeaking(attendeeId, "muted");
    this.emitSpeaking(attendeeId, speaking ? "speaking" : "quiet");
  }

  saveNotes(notes: string): void {
    this.set({ savedNotes: notes });
  }

  // ---- data messages ---------------------------------------------------

  subscribeTopic(topic: string, handler: DataMessageHandler): () => void {
    this.topics.set(topic, handler);
    return () => {
      if (this.topics.get(topic) === handler) this.topics.delete(topic);
    };
  }

  /** Local sends are not echoed (matches Chime); use `receive` to simulate peers. */
  send(topic: string, text: string): void {
    void topic;
    void text;
  }

  receive(topic: string, text: string): void {
    this.topics.get(topic)?.(text);
  }
}
