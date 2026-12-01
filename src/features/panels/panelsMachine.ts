/** Which side panel is open, plus the unread chat counter it owns. */
export type Panel = "none" | "chat" | "people" | "notes";

export interface PanelsState {
  open: Panel;
  unreadChat: number;
}

export type PanelsEvent =
  | { type: "TOGGLE"; panel: Exclude<Panel, "none"> }
  | { type: "CLOSE" }
  | { type: "CHAT_MESSAGES_ARRIVED"; count: number };

export const initialPanelsState: PanelsState = { open: "none", unreadChat: 0 };

export function panelsReducer(state: PanelsState, event: PanelsEvent): PanelsState {
  switch (event.type) {
    case "TOGGLE": {
      const open = state.open === event.panel ? "none" : event.panel;
      return { open, unreadChat: open === "chat" ? 0 : state.unreadChat };
    }
    case "CLOSE":
      return { ...state, open: "none" };
    case "CHAT_MESSAGES_ARRIVED":
      if (state.open === "chat" || event.count <= 0) return state;
      return { ...state, unreadChat: state.unreadChat + event.count };
  }
}
