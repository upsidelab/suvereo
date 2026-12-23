import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button.tsx";
import { EmptyState } from "@/components/util/empty-state.tsx";
import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { useBreadcrumbs } from "@/lib/breadcrumbs.ts";
import { PERMISSIONS } from "@/lib/permissions/codes.ts";
import type { Agent } from "@/lib/types.ts";
import { useApplicationContext } from "@/lib/use-application-context.ts";
import { NotFound } from "@/pages/not-found.tsx";
import { AgentPicker, AgentTile } from "./agent-picker.tsx";
import { AnswerAnnouncer } from "./answer-announcer.tsx";
import { sentFiles } from "./chat-files.ts";
import { ChatHeader } from "./chat-header.tsx";
import { ChatWindow } from "./chat-window.tsx";
import { ConversationTurn } from "./conversation-turn.tsx";
import { useAgentDetails } from "./hooks/use-agent-details.ts";
import { lastAgent, rememberAgent } from "./last-agent.ts";
import { Messages } from "./messages.tsx";
import { chatOf } from "./open-chats.ts";
import type { OutgoingMessage, UnsentMessage } from "./outgoing-message.ts";
import { describeSendError } from "./send-error.ts";
import { startTurn, type Turn } from "./turns.ts";

const api = new ApiClient(authenticationProviderInstance);

function AgentIntro({ name, description }: { name: string; description?: string }) {
  return (
    <div className="flex h-full flex-col items-center overflow-y-auto px-8 text-center">
      <div className="my-auto flex max-w-md flex-col items-center gap-2 py-8">
        <AgentTile className="mb-2 size-10" />
        <h2 className="text-title font-semibold text-fg-primary">{name}</h2>
        {description && <p className="whitespace-pre-line text-body text-fg-secondary">{description}</p>}
      </div>
    </div>
  );
}

function NoAgents() {
  const { currentDataSet, hasDataSetPermission } = useApplicationContext()!;

  return (
    <div className="flex grow flex-col justify-center overflow-y-auto">
      <EmptyState
        illustration="no-agents"
        title="No agents to talk to yet"
        description={`${currentDataSet!.name} has no agent you can use. Ask an admin to add one; it will show up here.`}
      >
        {hasDataSetPermission(PERMISSIONS.AGENT.ADD) && (
          <Button asChild>
            <Link to={`/data-sets/${currentDataSet!.id}/agents`}>Add agent</Link>
          </Button>
        )}
      </EmptyState>
    </div>
  );
}

function StartChat({ dataSetId, agents, agent }: { dataSetId: number; agents: Agent[]; agent: Agent }) {
  const navigate = useNavigate();
  const [firstTurn, setFirstTurn] = useState<Turn | null>(null);
  const [unsent, setUnsent] = useState<UnsentMessage | null>(null);
  const agentDetails = useAgentDetails(agent.id);
  const isOpen = useRef(false);

  useEffect(() => {
    isOpen.current = true;
    return () => {
      isOpen.current = false;
    };
  }, []);

  const start = async (message: OutgoingMessage, startedConversation?: Promise<number>) => {
    setFirstTurn(startTurn(message.text, sentFiles(message)));
    setUnsent(null);
    try {
      const conversationId = await (startedConversation ?? api.conversations().createConversation(agent.id));
      rememberAgent(dataSetId, agent.id);
      const chat = chatOf(conversationId);
      void chat.send(dataSetId, message);
      await chat.load();
      if (isOpen.current) navigate(`/data-sets/${dataSetId}/chat/${conversationId}`);
    } catch (error) {
      setUnsent({ message, reason: describeSendError(error) });
      setFirstTurn(null);
    }
  };

  return (
    <ChatWindow
      onSubmit={(message, startedConversation) => void start(message, startedConversation)}
      unsent={unsent}
      isStarting={firstTurn !== null}
      agentId={agent.id}
      canAttachFiles={!!agentDetails?.file_upload}
      placeholder="Write a message"
      agent={(
        <AgentPicker
          agents={agents}
          value={agent}
          disabled={firstTurn !== null}
          onChange={(id) => navigate(`/data-sets/${dataSetId}/chat/new/${id}`)}
        />
      )}
    >
      <AnswerAnnouncer turn={firstTurn ?? undefined} connection="ok" />
      {firstTurn ? (
        <Messages turnCount={1}>
          <ConversationTurn
            turn={firstTurn}
            conversationId={null}
            versions={new Map()}
            canRate={false}
            connection="ok"
          />
        </Messages>
      ) : <AgentIntro name={agent.name} description={agentDetails?.description} />}
    </ChatWindow>
  );
}

export function NewChat({ dataSetId }: { dataSetId: number }) {
  const { availableAgents, isLoadingAgents, hasDataSetPermission } = useApplicationContext()!;
  const { agent: agentId } = useParams();
  useBreadcrumbs("workspace", { label: "Chat" });

  const hasAgents = availableAgents.length > 0;
  const agent = agentId
    ? availableAgents.find(({ id }) => String(id) === agentId)
    : lastAgent(dataSetId, availableAgents);

  if (!hasDataSetPermission(PERMISSIONS.CONVERSATION.CONVERSE) || (!isLoadingAgents && hasAgents && !agent)) {
    return <><ChatHeader title="" /><NotFound /></>;
  }

  return (
    <>
      <ChatHeader title="New chat" isNewChat />
      {agent && <StartChat dataSetId={dataSetId} agents={availableAgents} agent={agent} />}
      {!isLoadingAgents && !hasAgents && <NoAgents />}
    </>
  );
}
