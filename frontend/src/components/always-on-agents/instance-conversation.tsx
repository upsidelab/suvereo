import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { RefreshCwIcon } from "lucide-react";
import { useParams } from "react-router-dom";
import { Button } from "@/components/ui/button.tsx";
import { PageMain } from "@/components/util/page-main.tsx";
import { PageHeading } from "@/components/util/page-heading.tsx";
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
  const processed = `${item.processed}${item.processedMore ? "+" : ""}`;
  const waiting = `${item.waiting}${item.waitingMore ? "+" : ""}`;
  if (item.processed) parts.push(`Processed ${processed} ${item.processed === 1 && !item.processedMore ? "event" : "events"}`);
  if (item.waiting) {
    const noun = item.waiting === 1 && !item.waitingMore ? "event" : "events";
    parts.push(item.processed ? `${waiting} waiting` : `${waiting} ${noun} waiting`);
  } else if (item.waitingMore) {
    parts.push("More events waiting");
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

function findScrollParent(element: HTMLElement | null): HTMLElement {
  for (let node = element?.parentElement; node; node = node.parentElement) {
    if (/(auto|scroll)/.test(getComputedStyle(node).overflowY) && node.scrollHeight > node.clientHeight) return node;
  }
  return document.documentElement;
}

const INSTANCE_REFRESH_MS = 5000;

function Conversation({ instance, refreshInstance }: { instance: AlwaysOnInstanceDetail; refreshInstance: () => void }) {
  const { hasDataSetPermission } = useApplicationContext()!;
  const { items, error, send, hasEarlier, loadingEarlier, loadEarlier, polling } = useInstanceChat(
    instance.id,
    instance.status
  );
  const [sending, setSending] = useState(false);
  const lastMessageRef = useRef<HTMLDivElement>(null);
  const distanceFromBottom = useRef<{ scroller: HTMLElement; distance: number } | null>(null);

  const canPost = instance.isOwner
    && instance.status !== "terminated"
    && hasDataSetPermission(PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.PUSH_EVENTS);
  const lastItem = items[items.length - 1];
  const lastStatus = lastItem?.kind === "message" ? lastItem.status : null;
  const lastKey = lastItem?.kind === "message" ? lastItem.eventId : lastItem?.key;

  useEffect(() => {
    lastMessageRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [lastKey, lastStatus]);

  useEffect(() => {
    if (!polling) return;
    const interval = setInterval(refreshInstance, INSTANCE_REFRESH_MS);
    return () => clearInterval(interval);
  }, [polling, refreshInstance]);

  useLayoutEffect(() => {
    const anchor = distanceFromBottom.current;
    if (anchor) anchor.scroller.scrollTop = anchor.scroller.scrollHeight - anchor.distance;
  });

  const handleLoadEarlier = async () => {
    const scroller = findScrollParent(lastMessageRef.current);
    distanceFromBottom.current = { scroller, distance: scroller.scrollHeight - scroller.scrollTop };
    try {
      await loadEarlier();
    } finally {
      requestAnimationFrame(() => {
        distanceFromBottom.current = null;
      });
    }
  };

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
        {hasEarlier && (
          <div className="flex justify-center !-mt-8 mb-8">
            <Button variant="outline" size="sm" onClick={handleLoadEarlier} disabled={loadingEarlier}>
              <RefreshCwIcon className={loadingEarlier ? "animate-spin" : undefined} />
              Load earlier messages
            </Button>
          </div>
        )}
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
  const { instanceId } = useParams();
  const [instance, setInstance] = useState<AlwaysOnInstanceDetail | null>(null);
  const [isAccessDenied, setIsAccessDenied] = useState(false);

  const fetchInstance = useCallback(async () => {
    if (!instanceId) return;
    try {
      setInstance(await api.alwaysOnAgents().getInstance(Number(instanceId)));
    } catch (fetchError) {
      if (fetchError instanceof ApiError && [403, 404].includes(fetchError.response.status)) {
        setIsAccessDenied(true);
        return;
      }
      throw fetchError;
    }
  }, [instanceId]);

  useEffect(() => {
    fetchInstance();
  }, [fetchInstance]);

  if (isAccessDenied || (instance && !instance.eventTypes.some(t => t.type === USER_MESSAGE_TYPE))) {
    return <NotFound />;
  }

  return (
    <PageMain className="h-full py-0">
      {instance && (
        <>
          <PageHeading
            title={instance.alwaysOnAgentKey}
            description={`Conversation with ${instance.createdByUserEmail}'s always-on agent`}
            className="sticky top-0 pt-4 bg-white z-10"
          >
            <div className="ml-auto flex items-center gap-3">
              <InstanceStatusBadge status={instance.status} />
            </div>
          </PageHeading>
          <Conversation instance={instance} refreshInstance={fetchInstance} />
        </>
      )}
    </PageMain>
  );
}
