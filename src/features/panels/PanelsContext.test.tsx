import { describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { PanelsProvider, usePanels } from "./PanelsContext";

describe("PanelsProvider", () => {
  it("throws when used outside the provider", () => {
    expect(() => renderHook(() => usePanels())).toThrow(/within PanelsProvider/);
  });

  it("toggles and closes panels", () => {
    const { result } = renderHook(() => usePanels(), { wrapper: PanelsProvider });
    expect(result.current.open).toBe("none");
    act(() => result.current.toggle("people"));
    expect(result.current.open).toBe("people");
    act(() => result.current.toggle("chat"));
    expect(result.current.open).toBe("chat");
    act(() => result.current.close());
    expect(result.current.open).toBe("none");
  });

  it("tracks unread chat and clears it when chat opens", () => {
    const { result } = renderHook(() => usePanels(), { wrapper: PanelsProvider });
    act(() => result.current.chatMessagesArrived(2));
    expect(result.current.unreadChat).toBe(2);
    act(() => result.current.toggle("chat"));
    expect(result.current.unreadChat).toBe(0);
    act(() => result.current.chatMessagesArrived(4));
    expect(result.current.unreadChat).toBe(0);
  });

  it("keeps stable callback identities across state changes", () => {
    const { result } = renderHook(() => usePanels(), { wrapper: PanelsProvider });
    const { toggle, close, chatMessagesArrived } = result.current;
    act(() => result.current.toggle("people"));
    expect(result.current.toggle).toBe(toggle);
    expect(result.current.close).toBe(close);
    expect(result.current.chatMessagesArrived).toBe(chatMessagesArrived);
  });
});
