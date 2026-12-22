import { useState, useEffect } from "react";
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

import type { AgentDetails } from "@/lib/types";
import type { OnPendingMessage } from "@/pages/data-sets/(id)/chat/index.tsx";
import type { OnSubmit } from "@/components/conversation-view/message-composer.tsx";
import { PERMISSIONS } from "@/lib/permissions/codes.ts";
import { useBreadcrumbs } from "@/lib/breadcrumbs.ts";

interface NewChatProps {
  onPendingMessage: OnPendingMessage;
}

const api = new ApiClient(authenticationProviderInstance);

export function NewChat({ onPendingMessage }: NewChatProps) {
  const { availableAgents, dataSetId, isLoadingAgents, hasDataSetPermission } = useApplicationContext()!;
  const canConverse = hasDataSetPermission(PERMISSIONS.CONVERSATION.CONVERSE);
  const { agent } = useParams();
  const navigate = useNavigate();
  const [agentDetails, setAgentDetails] = useState<AgentDetails>();
  useBreadcrumbs("workspace", { label: "Chat" });

  const selectedAgent = agent ? availableAgents.find(({ id }) => String(id) === agent) : availableAgents[0];
  const agentId = selectedAgent?.id;

  useEffect(() => {
    setAgentDetails(undefined);
    if (agentId === undefined) {
      return;
    }

    let isCurrent = true;
    api.agents().getAgentById(agentId)
      .then((details) => isCurrent && setAgentDetails(details))
      .catch((error) => console.error('Failed to load agent details:', error));
    return () => {
      isCurrent = false;
    };
  }, [agentId]);

  const onSubmit: OnSubmit = async (message, createdConversationId) => {
    const conversationId = createdConversationId || await api.conversations().createConversation(selectedAgent!.id);
    onPendingMessage(message, conversationId);
  }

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
      <ChatWindow className="pt-4" onSubmit={onSubmit} isLoading={false} conversationLocked={!canConverse} agentId={agentId} fileUploadEnabled={agentDetails?.file_upload}>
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
