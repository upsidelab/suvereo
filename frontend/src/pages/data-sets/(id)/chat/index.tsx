import { useMatch, useParams } from "react-router-dom";
import { ChatLayout } from "@/components/conversation-view/chat-layout.tsx";
import { ChatSession } from "@/components/conversation-view/chat-session.tsx";
import { NewChat } from "@/components/conversation-view/new-chat.tsx";

export function Chat() {
  const { id, chatId } = useParams();
  const dataSetId = Number(id);
  const isNewChat = useMatch("/data-sets/:id/chat/new/*") !== null;

  return (
    <ChatLayout dataSetId={dataSetId} openChatId={isNewChat ? null : Number(chatId)}>
      {isNewChat
        ? <NewChat dataSetId={dataSetId} />
        : <ChatSession key={chatId} dataSetId={dataSetId} conversationId={Number(chatId)} />}
    </ChatLayout>
  );
}
