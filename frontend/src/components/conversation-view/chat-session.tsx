import { useMemo } from "react";
import { useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { EmptyState } from "@/components/util/empty-state.tsx";
import { PERMISSIONS } from "@/lib/permissions/codes.ts";
import type { Conversation } from "@/lib/types.ts";
import { useApplicationContext } from "@/lib/use-application-context.ts";
import { NotFound } from "@/pages/not-found.tsx";
import { AgentName } from "./agent-picker.tsx";
import { AnswerAnnouncer } from "./answer-announcer.tsx";
import { ChatColumn } from "./chat-column.tsx";
import { fileVersions } from "./chat-files.ts";
import { ChatHeader } from "./chat-header.tsx";
import { ChatWindow } from "./chat-window.tsx";
import { ConversationTurn } from "./conversation-turn.tsx";
import { useAgentDetails } from "./hooks/use-agent-details.ts";
import { type LiveChat, useChat } from "./hooks/use-chat.ts";
import { useConversationBreadcrumbs } from "./hooks/use-conversation-breadcrumbs.ts";
import { rememberAgent } from "./last-agent.ts";
import { MessageNotice } from "./message-notice.tsx";
import { Messages } from "./messages.tsx";
import { type ReadOnlyReason, readOnlyReason } from "./read-only.ts";
import { ReadOnlyBar } from "./read-only-bar.tsx";

const titleOf = ({ conversation, turns }: LiveChat): string => {
  if (!conversation) return "";
  if (conversation.summary) return conversation.summary;
  if (conversation.is_execution_conversation) return "Conversation of a run";
  return turns[0]?.question?.text || "Untitled conversation";
};

interface LoadedChatProps {
  dataSetId: number;
  chat: LiveChat;
  conversation: Conversation;
  reason: ReadOnlyReason | null;
}

function LoadedChat({ dataSetId, chat, conversation, reason }: LoadedChatProps) {
  const { turns, connection } = chat;
  const agentDetails = useAgentDetails(reason ? undefined : conversation.agent.id);
  const versions = useMemo(() => fileVersions(turns), [turns]);

  const messages = (
    <Messages turnCount={turns.length}>
      {turns.map((turn, index) => (
        <ConversationTurn
          key={index}
          turn={turn}
          conversationId={conversation.id}
          versions={versions}
          canRate={reason === null}
          connection={index === turns.length - 1 ? connection : "ok"}
        />
      ))}
      {turns.length === 0 && <p className="text-center text-small text-fg-tertiary">No messages yet.</p>}
      {connection === "lost" && (
        <div role="alert">
          <MessageNotice action={<Button variant="outline" size="sm" onClick={chat.reconnect}>Try again</Button>}>
            The connection was lost, so the answer isn't here yet.
          </MessageNotice>
        </div>
      )}
    </Messages>
  );

  if (reason) {
    return (
      <>
        <div className="min-h-0 flex-1">{messages}</div>
        <ReadOnlyBar reason={reason} conversation={conversation} />
      </>
    );
  }

  return (
    <ChatWindow
      onSubmit={(message) => {
        rememberAgent(dataSetId, conversation.agent.id);
        void chat.send(dataSetId, message);
      }}
      unsent={chat.unsent}
      onEdit={chat.forgetUnsent}
      isAnswering={chat.isAnswering}
      conversationId={conversation.id}
      canAttachFiles={!!agentDetails?.file_upload}
      placeholder={turns.length > 0 ? "Ask a follow-up" : "Write a message"}
      agent={<AgentName name={conversation.agent.name} />}
    >
      {messages}
    </ChatWindow>
  );
}

function ChatSkeleton() {
  return (
    <div role="status" aria-label="Loading the conversation">
      <ChatColumn className="space-y-8 pt-6">
        <Skeleton className="ml-auto h-12 w-1/2 rounded-hero" />
        <div className="space-y-3">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-11/12" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      </ChatColumn>
    </div>
  );
}

export interface ChatSessionProps {
  dataSetId: number;
  conversationId: number;
}

export function ChatSession({ dataSetId, conversationId }: ChatSessionProps) {
  const { account, hasDataSetPermission, canOpen } = useApplicationContext()!;
  const { state } = useLocation();
  const chat = useChat(conversationId);
  const { loading, turns, connection } = chat;
  const isElsewhere = chat.conversation !== null && chat.conversation.data_set_id !== dataSetId;
  const conversation = isElsewhere ? null : chat.conversation;
  const title = isElsewhere ? "" : titleOf(chat);
  const reason = conversation && readOnlyReason(conversation, {
    email: account?.email,
    canConverse: hasDataSetPermission(PERMISSIONS.CONVERSATION.CONVERSE),
  });
  const isSomeoneElses = reason === "someone-else";
  useConversationBreadcrumbs(title, reason === "run" ? "run" : isSomeoneElses ? "list" : "chat");

  if (loading === "not-found" || isElsewhere) {
    return (
      <>
        <ChatHeader title="" />
        <NotFound />
      </>
    );
  }

  const conversationsPath = `/data-sets/${dataSetId}/conversations${state?.conversationsSearch ?? ""}`;

  return (
    <>
      <ChatHeader
        title={title}
        conversationsPath={isSomeoneElses && canOpen("conversations") ? conversationsPath : undefined}
      />
      <AnswerAnnouncer turn={chat.unsent ? undefined : turns[turns.length - 1]} connection={connection} />
      {conversation && <LoadedChat dataSetId={dataSetId} chat={chat} conversation={conversation} reason={reason} />}
      {!conversation && loading === "pending" && <ChatSkeleton />}
      {!conversation && loading === "failed" && (
        <EmptyState
          title="This conversation didn't load"
          description="Something went wrong on the way. Try again in a moment."
        >
          <Button variant="outline" onClick={() => void chat.retryLoading()}>Try again</Button>
        </EmptyState>
      )}
    </>
  );
}
