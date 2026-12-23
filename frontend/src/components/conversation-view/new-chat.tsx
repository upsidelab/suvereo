import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useApplicationContext } from "@/lib/use-application-context.ts";
import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { PageMain } from "@/components/util/page-main.tsx";
import { PageHeading } from "@/components/util/page-heading.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { EmptyState } from "@/components/util/empty-state.tsx";
import { ChatWindow } from "@/components/conversation-view/chat-window.tsx";
import { NotFound } from "@/pages/not-found.tsx";
import { PERMISSIONS } from "@/lib/permissions/codes.ts";
import { useBreadcrumbs } from "@/lib/breadcrumbs.ts";
import { useAgentDetails } from "./hooks/use-agent-details.ts";
import { chatOf } from "./open-chats.ts";
import type { OutgoingMessage, UnsentMessage } from "./outgoing-message.ts";
import { describeSendError } from "./send-error.ts";

const api = new ApiClient(authenticationProviderInstance);

export function NewChat() {
  const { availableAgents, dataSetId, isLoadingAgents, hasDataSetPermission } = useApplicationContext()!;
  const canConverse = hasDataSetPermission(PERMISSIONS.CONVERSATION.CONVERSE);
  const { agent } = useParams();
  const navigate = useNavigate();
  const [isStarting, setIsStarting] = useState(false);
  const [unsent, setUnsent] = useState<UnsentMessage | null>(null);
  useBreadcrumbs("workspace", { label: "Chat" });

  const selectedAgent = agent ? availableAgents.find(({ id }) => String(id) === agent) : availableAgents[0];
  const agentId = selectedAgent?.id;

  const agentDetails = useAgentDetails(agentId);
  const isOpen = useRef(false);

  useEffect(() => {
    isOpen.current = true;
    return () => {
      isOpen.current = false;
    };
  }, []);

  const start = async (message: OutgoingMessage, startedConversation?: Promise<number>) => {
    setIsStarting(true);
    setUnsent(null);
    try {
      const conversationId = await (startedConversation ?? api.conversations().createConversation(agentId!));
      void chatOf(conversationId).send(dataSetId!, message);
      if (isOpen.current) navigate(`/data-sets/${dataSetId}/chat/${conversationId}`);
    } catch (error) {
      setUnsent({ message, reason: describeSendError(error) });
      setIsStarting(false);
    }
  };

  if (isLoadingAgents) {
    return null;
  }

  if (availableAgents.length === 0) {
    return (
      <PageMain>
        <PageHeading title="Chat" />
        <EmptyState title="No agents yet" description="This workspace has no agents to talk to.">
          {hasDataSetPermission(PERMISSIONS.AGENT.ADD) && (
            <Button asChild>
              <Link to={`/data-sets/${dataSetId}/agents`}>Add an agent</Link>
            </Button>
          )}
        </EmptyState>
      </PageMain>
    );
  }

  if (!selectedAgent) {
    return <NotFound />;
  }

  return (
    <PageMain className="flex grow flex-col pb-0">
      <PageHeading
        title={selectedAgent.name}
        description="Start a new conversation."
        className="sticky top-0 bg-background z-10"
      >
        {availableAgents.length > 1 && (
          <Select value={String(agentId)} onValueChange={(id) => navigate(`/data-sets/${dataSetId}/chat/new/${id}`)}>
            <SelectTrigger aria-label="Agent" className="w-60">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {availableAgents.map(({ id, name }) => (
                <SelectItem key={id} value={String(id)}>{name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </PageHeading>
      <ChatWindow
        className="pt-4"
        onSubmit={(message, startedConversation) => void start(message, startedConversation)}
        unsent={unsent}
        isLoading={isStarting}
        conversationLocked={!canConverse}
        agentId={agentId}
        fileUploadEnabled={agentDetails?.file_upload}
      >
        <div className="grow flex items-start justify-center pt-16">
          {agentDetails?.description && (
            <div className="text-center space-y-4 max-w-2xl px-6">
              <div className="bg-background rounded-lg p-6">
                <p className="text-fg-tertiary text-base leading-relaxed">
                  {agentDetails.description}
                </p>
              </div>
            </div>
          )}
        </div>
      </ChatWindow>
    </PageMain>
  );
}
