import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef } from "react";
import { ChatMessage, useChat } from "../hooks/useChat";
import { usePanels } from "../features/panels/PanelsContext";

interface ChatContextType {
  messages: ChatMessage[];
  sendMessage: (text: string) => { error?: string };
  sendReaction: (messageId: string, emoji: string) => void;
  unreadCount: number;
  isChatOpen: boolean;
  toggleChat: () => void;
}

export const ChatContext = createContext<ChatContextType | null>(null);

export function ChatProvider({
  children,
  senderName,
}: {
  children: React.ReactNode;
  senderName?: string;
}): JSX.Element {
  const { messages, sendMessage, sendReaction } = useChat(senderName);
  const panels = usePanels();
  const prevCount = useRef(messages.length);

  useEffect(() => {
    const delta = messages.length - prevCount.current;
    prevCount.current = messages.length;
    if (delta > 0) panels.chatMessagesArrived(delta);
  }, [messages.length, panels]);

  const toggleChat = useCallback(() => panels.toggle("chat"), [panels]);

  const value = useMemo(
    () => ({
      messages,
      sendMessage,
      sendReaction,
      unreadCount: panels.unreadChat,
      isChatOpen: panels.open === "chat",
      toggleChat,
    }),
    [messages, sendMessage, sendReaction, panels.unreadChat, panels.open, toggleChat],
  );

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

export function useChatContext(): ChatContextType {
  const context = useContext(ChatContext);
  if (!context) throw new Error("useChatContext must be used within a ChatProvider");
  return context;
}
