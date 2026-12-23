import { useMatch, useParams } from "react-router-dom";
import { ChatSession } from "@/components/conversation-view/chat-session.tsx";
import { NewChat } from "@/components/conversation-view/new-chat.tsx";
import { RequirePermission } from "@/components/util/require-permission.tsx";
import { DATA_SET_PAGES } from "@/lib/permissions/pages.ts";

export function Chat() {
  const { id: dataSetId, chatId } = useParams();
  const isNewChat = useMatch("/data-sets/:id/chat/new/*") !== null;

  if (isNewChat) {
    return (
      <RequirePermission dataSetAnyOf={DATA_SET_PAGES.history}>
        <NewChat />
      </RequirePermission>
    );
  }

  return <ChatSession key={chatId} dataSetId={Number(dataSetId)} conversationId={Number(chatId)} />;
}
