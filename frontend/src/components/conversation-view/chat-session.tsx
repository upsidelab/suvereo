import { useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import { PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { EmptyState } from "@/components/util/empty-state.tsx";
import { PageHeading } from "@/components/util/page-heading.tsx";
import { PageMain } from "@/components/util/page-main.tsx";
import { PERMISSIONS } from "@/lib/permissions/codes.ts";
import type { Conversation } from "@/lib/types.ts";
import { useApplicationContext } from "@/lib/use-application-context.ts";
import { NotFound } from "@/pages/not-found.tsx";
import { AnswerAnnouncer } from "./answer-announcer.tsx";
import { fileVersions } from "./chat-files.ts";
import { ChatWindow } from "./chat-window.tsx";
import { ConnectionLost } from "./connection-lost.tsx";
import { ConversationTurn } from "./conversation-turn.tsx";
import { useAgentDetails } from "./hooks/use-agent-details.ts";
import { type LiveChat, useChat } from "./hooks/use-chat.ts";
import { useConversationBreadcrumbs } from "./hooks/use-conversation-breadcrumbs.ts";
import { useLatestInView } from "./hooks/use-latest-in-view.ts";
import { isOwnConversation, readOnlyReason } from "./read-only.ts";

const titleOf = ({ conversation, turns }: LiveChat): string => {
  if (conversation?.is_execution_conversation) return conversation.summary || "Conversation of a run";
  return conversation?.summary || turns[0]?.question?.text || "";
};

interface LoadedChatProps {
  dataSetId: number;
  chat: LiveChat;
  conversation: Conversation;
}

function LoadedChat({ dataSetId, chat, conversation }: LoadedChatProps) {
  const { account, hasDataSetPermission } = useApplicationContext()!;
  const { turns, connection, isAnswering } = chat;
  const reader = { email: account?.email, canConverse: hasDataSetPermission(PERMISSIONS.CONVERSATION.CONVERSE) };
  const isReadOnly = readOnlyReason(conversation, reader) !== null;
  const agentDetails = useAgentDetails(isReadOnly ? undefined : conversation.agent.id);
  const versions = useMemo(() => fileVersions(turns), [turns]);
  const contentRef = useRef<HTMLDivElement>(null);
  useLatestInView(contentRef, turns.length);

  return (
    <>
      <PageHeading
        title={titleOf(chat)}
        description={`Chat with ${conversation.agent.name}`}
        className="sticky top-0 z-10 bg-background pt-4"
      >
        {reader.canConverse && (
          <Button asChild variant="outline">
            <Link to={`/data-sets/${dataSetId}/chat/new/${conversation.agent.id}`}>
              <PlusIcon />
              New Chat
            </Link>
          </Button>
        )}
      </PageHeading>
      <ChatWindow
        className="pt-16"
        onSubmit={(message) => void chat.send(dataSetId, message)}
        unsent={chat.unsent}
        isLoading={isAnswering}
        conversationLocked={isReadOnly}
        conversationId={conversation.id}
        fileUploadEnabled={agentDetails?.file_upload}
      >
        <div className="flex-1 grow">
          <div ref={contentRef} className="space-y-4 pb-8">
            {turns.map((turn, index) => (
              <ConversationTurn
                key={index}
                turn={turn}
                conversationId={conversation.id}
                versions={versions}
                canGiveFeedback={isOwnConversation(conversation, reader)}
                connection={connection}
              />
            ))}
            {connection === "lost" && <ConnectionLost onRetry={chat.reconnect} />}
          </div>
        </div>
      </ChatWindow>
    </>
  );
}

function ChatSkeleton() {
  return (
    <div role="status" aria-label="Loading the conversation" className="space-y-4 py-10">
      <Skeleton className="h-8 w-64" />
      <Skeleton className="ml-auto h-10 w-1/2" />
      <Skeleton className="h-32 w-3/4" />
    </div>
  );
}

export interface ChatSessionProps {
  dataSetId: number;
  conversationId: number;
}

export function ChatSession({ dataSetId, conversationId }: ChatSessionProps) {
  const chat = useChat(conversationId);
  const { loading, conversation, turns, connection } = chat;
  const isElsewhere = conversation !== null && conversation.data_set_id !== dataSetId;
  useConversationBreadcrumbs(isElsewhere ? "" : titleOf(chat), !!conversation?.is_execution_conversation);

  if (loading === "not-found" || isElsewhere) {
    return <NotFound />;
  }

  return (
    <PageMain className="flex grow flex-col py-0">
      <AnswerAnnouncer turn={turns[turns.length - 1]} connection={connection} />
      {conversation && <LoadedChat dataSetId={dataSetId} chat={chat} conversation={conversation} />}
      {!conversation && loading === "pending" && <ChatSkeleton />}
      {!conversation && loading === "failed" && (
        <EmptyState
          title="This conversation didn't load"
          description="Something went wrong on the way. Try again in a moment."
        >
          <Button variant="outline" onClick={() => void chat.retryLoading()}>Try again</Button>
        </EmptyState>
      )}
    </PageMain>
  );
}
