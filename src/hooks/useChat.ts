import { useCallback, useEffect, useRef, useState } from "react";
import { useDataMessaging } from "@meeting-sdk";
import { generateAttendeeName } from "../utils/attendee";

export interface ChatMessage {
  id: string;
  senderName: string;
  text: string;
  timestamp: number;
  reactions: Record<string, string[]>;
}

interface ChatMessagePayload {
  senderName: string;
  message: string;
  messageId: string;
  timestamp: number;
}

interface ChatReactionPayload {
  messageId: string;
  emoji: string;
  senderName: string;
}

export const CHAT_MESSAGE_TOPIC = "chat-message";
export const CHAT_REACTION_TOPIC = "chat-reaction";
const MAX_MESSAGE_PAYLOAD_BYTES = 2048;
const MAX_MESSAGES = 500;

function parsePayload<T>(text: string, topic: string): T | null {
  try {
    return JSON.parse(text) as T;
  } catch {
    console.warn(`useChat: dropped malformed ${topic} payload`);
    return null;
  }
}

function appendMessage(prev: ChatMessage[], msg: ChatMessage): ChatMessage[] {
  if (prev.some((m) => m.id === msg.id)) return prev;
  const updated = [...prev, msg];
  return updated.length > MAX_MESSAGES ? updated.slice(-MAX_MESSAGES) : updated;
}

export function toggleReaction(
  messages: ChatMessage[],
  messageId: string,
  emoji: string,
  who: string,
): ChatMessage[] {
  return messages.map((msg) => {
    if (msg.id !== messageId) return msg;
    const reactions = { ...msg.reactions };
    const names = reactions[emoji] ? [...reactions[emoji]] : [];
    const idx = names.indexOf(who);
    if (idx >= 0) names.splice(idx, 1);
    else names.push(who);
    if (names.length === 0) delete reactions[emoji];
    else reactions[emoji] = names;
    return { ...msg, reactions };
  });
}

export function useChat(senderName?: string) {
  const messaging = useDataMessaging();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const senderNameRef = useRef<string>(senderName || generateAttendeeName());

  useEffect(() => {
    if (senderName) senderNameRef.current = senderName;
  }, [senderName]);

  const handleChatMessage = useCallback((text: string) => {
    const payload = parsePayload<ChatMessagePayload>(text, CHAT_MESSAGE_TOPIC);
    if (!payload) return;
    setMessages((prev) =>
      appendMessage(prev, {
        id: payload.messageId,
        senderName: payload.senderName,
        text: payload.message,
        timestamp: payload.timestamp,
        reactions: {},
      }),
    );
  }, []);

  const handleChatReaction = useCallback((text: string) => {
    const payload = parsePayload<ChatReactionPayload>(text, CHAT_REACTION_TOPIC);
    if (!payload) return;
    setMessages((prev) => toggleReaction(prev, payload.messageId, payload.emoji, payload.senderName));
  }, []);

  useEffect(() => {
    if (!messaging.ready) return;
    const unsubMessage = messaging.subscribe(CHAT_MESSAGE_TOPIC, handleChatMessage);
    const unsubReaction = messaging.subscribe(CHAT_REACTION_TOPIC, handleChatReaction);
    return () => {
      unsubMessage();
      unsubReaction();
    };
  }, [messaging, handleChatMessage, handleChatReaction]);

  const sendMessage = useCallback(
    (text: string): { error?: string } => {
      if (!messaging.ready || !text.trim()) return {};
      const messageId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const payload: ChatMessagePayload = {
        senderName: senderNameRef.current,
        message: text.trim(),
        messageId,
        timestamp: Date.now(),
      };
      const payloadStr = JSON.stringify(payload);
      if (new TextEncoder().encode(payloadStr).length > MAX_MESSAGE_PAYLOAD_BYTES) {
        return { error: "Message is too long to send" };
      }
      messaging.send(CHAT_MESSAGE_TOPIC, payloadStr);
      setMessages((prev) =>
        appendMessage(prev, {
          id: messageId,
          senderName: payload.senderName,
          text: payload.message,
          timestamp: payload.timestamp,
          reactions: {},
        }),
      );
      return {};
    },
    [messaging],
  );

  const sendReaction = useCallback(
    (messageId: string, emoji: string) => {
      if (!messaging.ready) return;
      const payload: ChatReactionPayload = { messageId, emoji, senderName: senderNameRef.current };
      messaging.send(CHAT_REACTION_TOPIC, JSON.stringify(payload));
      setMessages((prev) => toggleReaction(prev, messageId, emoji, senderNameRef.current));
    },
    [messaging],
  );

  return { messages, sendMessage, sendReaction, senderName: senderNameRef.current };
}
