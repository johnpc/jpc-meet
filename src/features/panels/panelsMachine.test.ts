import { describe, expect, it } from "vitest";
import { initialPanelsState, panelsReducer, type PanelsState } from "./panelsMachine";

describe("panelsReducer", () => {
  it("starts with no panel open and no unread chat", () => {
    expect(initialPanelsState).toEqual({ open: "none", unreadChat: 0 });
  });

  it("toggling a panel opens it, and toggling again closes it", () => {
    const open = panelsReducer(initialPanelsState, { type: "TOGGLE", panel: "people" });
    expect(open.open).toBe("people");
    expect(panelsReducer(open, { type: "TOGGLE", panel: "people" }).open).toBe("none");
  });

  it("toggling a different panel switches directly to it", () => {
    const people = panelsReducer(initialPanelsState, { type: "TOGGLE", panel: "people" });
    expect(panelsReducer(people, { type: "TOGGLE", panel: "chat" }).open).toBe("chat");
  });

  it("opening chat clears the unread counter; other panels keep it", () => {
    const unread: PanelsState = { open: "none", unreadChat: 3 };
    expect(panelsReducer(unread, { type: "TOGGLE", panel: "chat" })).toEqual({ open: "chat", unreadChat: 0 });
    expect(panelsReducer(unread, { type: "TOGGLE", panel: "people" })).toEqual({ open: "people", unreadChat: 3 });
  });

  it("the notes panel toggles like the others and keeps the unread chat count", () => {
    const unread: PanelsState = { open: "chat", unreadChat: 0 };
    const notes = panelsReducer(panelsReducer(unread, { type: "CHAT_MESSAGES_ARRIVED", count: 1 }), {
      type: "TOGGLE",
      panel: "notes",
    });
    expect(notes).toEqual({ open: "notes", unreadChat: 0 });
    const withUnread = panelsReducer(notes, { type: "CHAT_MESSAGES_ARRIVED", count: 2 });
    expect(withUnread).toEqual({ open: "notes", unreadChat: 2 });
    expect(panelsReducer(withUnread, { type: "TOGGLE", panel: "notes" })).toEqual({ open: "none", unreadChat: 2 });
  });

  it("CLOSE closes whatever is open and keeps the unread count", () => {
    const state: PanelsState = { open: "people", unreadChat: 2 };
    expect(panelsReducer(state, { type: "CLOSE" })).toEqual({ open: "none", unreadChat: 2 });
  });

  it("counts arriving chat messages only while chat is not open", () => {
    const closed = panelsReducer(initialPanelsState, { type: "CHAT_MESSAGES_ARRIVED", count: 2 });
    expect(closed.unreadChat).toBe(2);
    expect(panelsReducer(closed, { type: "CHAT_MESSAGES_ARRIVED", count: 1 }).unreadChat).toBe(3);
    const chat: PanelsState = { open: "chat", unreadChat: 0 };
    expect(panelsReducer(chat, { type: "CHAT_MESSAGES_ARRIVED", count: 5 })).toBe(chat);
  });

  it("ignores non-positive message counts", () => {
    expect(panelsReducer(initialPanelsState, { type: "CHAT_MESSAGES_ARRIVED", count: 0 })).toBe(initialPanelsState);
    expect(panelsReducer(initialPanelsState, { type: "CHAT_MESSAGES_ARRIVED", count: -1 })).toBe(initialPanelsState);
  });
});
