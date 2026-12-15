import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeftIcon } from "lucide-react";
import { PageMain } from "@/components/util/page-main.tsx";
import { PageHeading } from "@/components/util/page-heading.tsx";
import { Button } from "@/components/ui/button.tsx";
import { NotFound } from "@/pages/not-found.tsx";
import { ChatWindow } from "@/components/conversation-view/chat-window.tsx";
import { MessageBubble } from "@/components/conversation-view/message-bubble.tsx";
import { MessageBubbleTyping } from "@/components/conversation-view/message-bubble-typing.tsx";
import { MessageError } from "@/components/conversation-view/message-error.tsx";
import { InstanceStatusBadge } from "@/components/always-on-agents/status-badges.tsx";
import { useInstanceChat } from "@/components/always-on-agents/hooks/use-instance-chat.ts";
import { ChatItem, ChatSummaryItem, USER_MESSAGE_TYPE } from "@/components/always-on-agents/chat-history.ts";
import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { useApplicationContext } from "@/lib/use-application-context.ts";
import { PERMISSIONS } from "@/lib/permissions/codes.ts";
import { ApiError } from "@/lib/api-error.ts";
import { AlwaysOnInstanceDetail, AlwaysOnInstanceStatus } from "@/lib/types.ts";
import type { Message } from "@/components/conversation-view/message-composer.tsx";

const api = new ApiClient(authenticationProviderInstance);

function SummaryRow({ item }: { item: ChatSummaryItem }) {
  const parts = [];
  if (item.processed) parts.push(`Processed ${item.processed} ${item.processed === 1 ? "event" : "events"}`);
  if (item.waiting) {
    const noun = item.waiting === 1 ? "event" : "events";
    parts.push(item.processed ? `${item.waiting} waiting` : `${item.waiting} ${noun} waiting`);
  }
  return <p className="text-center text-xs text-muted-foreground">{parts.join(" · ")}</p>;
}

function ChatRows({ item, instanceStatus }: { item: ChatItem; instanceStatus: AlwaysOnInstanceStatus }) {
  if (item.kind === "summary") return <SummaryRow item={item} />;
  const queuedLabel = instanceStatus === "paused" ? "Queued (instance is paused)" : "Queued";
  return (
    <>
      <MessageBubble text={item.text} variant="primary" questionId={null} />
      {item.status === "pending" && <p className="text-right text-xs text-muted-foreground">{queuedLabel}</p>}
      {item.status === "in_progress" && <MessageBubbleTyping statusText="Thinking..." />}
      {item.reply && <MessageBubble text={item.reply} variant="secondary" questionId={null} />}
      {item.error && <MessageError text={item.error} />}
    </>
  );
}

function Conversation({ instance }: { instance: AlwaysOnInstanceDetail }) {
  const { account, hasDataSetPermission } = useApplicationContext()!;
  const { items, error, send } = useInstanceChat(instance.id, instance.status);
  const [sending, setSending] = useState(false);
  const lastMessageRef = useRef<HTMLDivElement>(null);

  const canPost = instance.ownerEmail === account?.email
    && instance.status !== "terminated"
    && hasDataSetPermission(PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.PUSH_EVENTS);
  const lastItem = items[items.length - 1];
  const lastStatus = lastItem?.kind === "message" ? lastItem.status : null;

  useEffect(() => {
    lastMessageRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [items.length, lastStatus]);

  const handleSubmit = async (message: Message) => {
    setSending(true);
    try {
      await send(message.text);
    } finally {
      setSending(false);
    }
  };

  return (
    <ChatWindow className="pt-16" onSubmit={handleSubmit} isLoading={sending} conversationLocked={!canPost}>
      <div className="grow flex-1 space-y-4">
        {error && <MessageError text={error} />}
        {items.map(item => (
          <ChatRows
            key={item.kind === "message" ? `m-${item.eventId}` : item.key}
            item={item}
            instanceStatus={instance.status}
          />
        ))}
        <div className="mb-4" />
        <div ref={lastMessageRef} />
      </div>
    </ChatWindow>
  );
}

export function InstanceConversation() {
  const { id: dataSetId, instanceId } = useParams();
  const [instance, setInstance] = useState<AlwaysOnInstanceDetail | null>(null);
  const [isAccessDenied, setIsAccessDenied] = useState(false);

  useEffect(() => {
    if (!instanceId) return;
    let active = true;
    const fetchInstance = () =>
      api.alwaysOnAgents().getInstance(Number(instanceId)).then(data => {
        if (active) setInstance(data);
      }).catch(fetchError => {
        if (!active) return;
        if (fetchError instanceof ApiError && [403, 404].includes(fetchError.response.status)) {
          setIsAccessDenied(true);
          return;
        }
        throw fetchError;
      });
    fetchInstance();
    const interval = setInterval(fetchInstance, 5000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [instanceId]);

  if (isAccessDenied || (instance && !instance.eventTypes.some(t => t.type === USER_MESSAGE_TYPE))) {
    return <NotFound />;
  }

  return (
    <PageMain className="h-full py-0">
      {instance && (
        <>
          <PageHeading
            title={instance.alwaysOnAgentKey}
            description={`Conversation with ${instance.ownerEmail}'s always-on agent`}
            className="sticky top-0 pt-4 bg-white z-10"
          >
            <div className="ml-auto flex items-center gap-3">
              <InstanceStatusBadge status={instance.status} />
              <Button variant="outline" asChild>
                <Link to={`/data-sets/${dataSetId}/always-on-agents/${instance.id}`}>
                  <ArrowLeftIcon className="h-4 w-4" />Instance
                </Link>
              </Button>
            </div>
          </PageHeading>
          <Conversation instance={instance} />
        </>
      )}
    </PageMain>
  );
}
