import { useContext } from "react";
import {
  Chat,
  ControlBarButton,
} from "amazon-chime-sdk-component-library-react";
import { ChatContext } from "../context/ChatContext";

const ChatToggleButton = () => {
  const context = useContext(ChatContext);

  if (!context) {
    return null;
  }

  const { unreadCount, toggleChat, isChatOpen } = context;

  return (
    <ControlBarButton
      icon={<Chat />}
      onClick={toggleChat}
      label="Chat"
      isSelected={isChatOpen}
      data-count={unreadCount}
      data-testid="chat-toggle"
    />
  );
};

export default ChatToggleButton;
