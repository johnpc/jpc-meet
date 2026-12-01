import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, screen } from "@testing-library/react";
import { backend } from "@meeting-sdk";
import {
  connectFakeMeeting,
  fakeStore,
  renderInMeeting,
} from "../../test/meeting";
import { NotesView, downloadText } from "./NotesView";

async function tick(ms: number): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

function say(text: string): void {
  act(() => {
    fakeStore.speak("attendee-1", text);
  });
}

async function generate(): Promise<void> {
  fireEvent.click(screen.getByTestId("generate-notes"));
  await tick(300);
}

function installClipboard(): ReturnType<typeof vi.fn> {
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText },
    configurable: true,
  });
  return writeText;
}

function installObjectUrls(): {
  create: ReturnType<typeof vi.fn>;
  revoke: ReturnType<typeof vi.fn>;
} {
  const create = vi.fn().mockReturnValue("blob:fake-notes");
  const revoke = vi.fn();
  Object.defineProperty(URL, "createObjectURL", {
    value: create,
    configurable: true,
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    value: revoke,
    configurable: true,
  });
  return { create, revoke };
}

describe("downloadText", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(URL, "createObjectURL");
    Reflect.deleteProperty(URL, "revokeObjectURL");
  });

  it("clicks a temporary anchor pointing at a blob of the text and revokes it", () => {
    const { create, revoke } = installObjectUrls();
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(function (this: HTMLAnchorElement) {
        expect(this.href).toBe("blob:fake-notes");
        expect(this.download).toBe("notes.md");
      });
    downloadText("notes.md", "# hi");
    expect(click).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith(expect.any(Blob));
    expect(create.mock.calls[0][0].type).toBe("text/markdown;charset=utf-8");
    expect(revoke).toHaveBeenCalledWith("blob:fake-notes");
  });
});

describe("NotesView", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    Reflect.deleteProperty(navigator, "clipboard");
    Reflect.deleteProperty(URL, "createObjectURL");
    Reflect.deleteProperty(URL, "revokeObjectURL");
  });

  it("cannot generate until the transcript has a final line, and says why", async () => {
    connectFakeMeeting();
    renderInMeeting(<NotesView />);
    await tick(0);
    const button = screen.getByTestId("generate-notes");
    expect(button).toHaveTextContent("Generate notes");
    expect(button).toBeDisabled();
    expect(screen.getByText(/turn on live captions first/)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Copy" }),
    ).not.toBeInTheDocument();
    say("now there is something to summarize");
    expect(button).not.toBeDisabled();
    expect(
      screen.queryByText(/turn on live captions first/),
    ).not.toBeInTheDocument();
  });

  it("generates notes, renders them as Markdown and offers copy and download", async () => {
    connectFakeMeeting({ remotes: [{ name: "Ada Lovelace" }] });
    renderInMeeting(<NotesView />);
    await tick(0);
    say("we should ship on friday");

    fireEvent.click(screen.getByTestId("generate-notes"));
    expect(screen.getByTestId("generate-notes")).toHaveTextContent(
      "Summarizing…",
    );
    expect(screen.getByTestId("generate-notes")).toBeDisabled();
    await tick(300);

    expect(screen.getByTestId("generate-notes")).toHaveTextContent(
      "Regenerate notes",
    );
    const article = screen.getByTestId("notes-markdown");
    expect(article.querySelector("h2")).toHaveTextContent("Summary");
    expect(article).toHaveTextContent(
      'A 1-line conversation in "fake-meeting-test" between Ada Lovelace.',
    );
    expect(article.querySelector("li")).toHaveTextContent(
      "Ada Lovelace: we should ship on friday",
    );
    expect(screen.getByRole("button", { name: "Copy" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Download .md" }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Notes from earlier/)).not.toBeInTheDocument();
  });

  it("keeps the last notes visible but stale while regenerating", async () => {
    connectFakeMeeting();
    renderInMeeting(<NotesView />);
    await tick(0);
    say("first point");
    await generate();
    say("second point");
    fireEvent.click(screen.getByTestId("generate-notes"));
    expect(screen.getByTestId("notes-markdown")).toHaveClass(
      "notes-markdown--stale",
    );
    expect(screen.getByTestId("generate-notes")).toHaveTextContent(
      "Summarizing…",
    );
    await tick(300);
    expect(screen.getByTestId("notes-markdown")).not.toHaveClass(
      "notes-markdown--stale",
    );
    expect(screen.getByTestId("notes-markdown")).toHaveTextContent(
      "2-line conversation",
    );
  });

  it("copies the notes to the clipboard and confirms briefly", async () => {
    const writeText = installClipboard();
    connectFakeMeeting();
    renderInMeeting(<NotesView />);
    await tick(0);
    say("copy me");
    await generate();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    });
    expect(writeText).toHaveBeenCalledWith(fakeStore.getSnapshot().savedNotes);
    expect(screen.getByRole("button", { name: "Copied" })).toBeInTheDocument();
    await tick(1500);
    expect(screen.getByRole("button", { name: "Copy" })).toBeInTheDocument();
  });

  it("still confirms the copy when the browser has no clipboard API", async () => {
    connectFakeMeeting();
    renderInMeeting(<NotesView />);
    await tick(0);
    say("copy me");
    await generate();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    });
    expect(screen.getByRole("button", { name: "Copied" })).toBeInTheDocument();
  });

  it("downloads the notes as a Markdown file named after the meeting", async () => {
    const { create, revoke } = installObjectUrls();
    const downloads: Array<{ href: string; download: string }> = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloads.push({ href: this.href, download: this.download });
    });
    connectFakeMeeting();
    renderInMeeting(<NotesView />);
    await tick(0);
    say("download me");
    await generate();

    fireEvent.click(screen.getByRole("button", { name: "Download .md" }));
    expect(downloads).toEqual([
      {
        href: "blob:fake-notes",
        download: "meeting-notes-fake-meeting-test.md",
      },
    ]);
    expect(create).toHaveBeenCalledTimes(1);
    expect(revoke).toHaveBeenCalledWith("blob:fake-notes");

    // After leaving the meeting the notes are still downloadable under a generic name.
    act(() => fakeStore.leave());
    fireEvent.click(screen.getByRole("button", { name: "Download .md" }));
    expect(downloads[1].download).toBe("meeting-notes-meeting.md");
  });

  it("shows notes saved earlier in the meeting with a hint to regenerate", async () => {
    fakeStore.saveNotes("## Earlier\nsomething");
    connectFakeMeeting();
    renderInMeeting(<NotesView />);
    await tick(0);
    expect(
      screen.getByText(/Notes from earlier in this meeting/),
    ).toBeInTheDocument();
    expect(
      screen.getByTestId("notes-markdown").querySelector("h2"),
    ).toHaveTextContent("Earlier");
    expect(screen.getByTestId("generate-notes")).toHaveTextContent(
      "Regenerate notes",
    );
    expect(screen.getByTestId("generate-notes")).toBeDisabled();
    expect(
      screen.queryByText(/turn on live captions first/),
    ).not.toBeInTheDocument();
  });

  it("shows the model's error and keeps the previous notes", async () => {
    connectFakeMeeting();
    renderInMeeting(<NotesView />);
    await tick(0);
    say("first point");
    await generate();
    vi.spyOn(backend, "generateNotes").mockRejectedValue(
      new Error("Model unavailable"),
    );
    await generate();
    expect(screen.getByRole("alert")).toHaveTextContent("Model unavailable");
    expect(screen.getByTestId("notes-markdown")).toHaveTextContent(
      "1-line conversation",
    );
    expect(screen.getByTestId("generate-notes")).toHaveTextContent(
      "Regenerate notes",
    );
  });
});
