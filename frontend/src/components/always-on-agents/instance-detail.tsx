import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { BanIcon, ListIcon, PauseIcon, PlayIcon } from "lucide-react";
import { PageMain } from "@/components/util/page-main.tsx";
import { PageHeading } from "@/components/util/page-heading.tsx";
import { NotFound } from "@/pages/not-found.tsx";
import { Button } from "@/components/ui/button.tsx";
import { InstanceStatusBadge } from "@/components/always-on-agents/status-badges.tsx";
import { EVENT_STATUS_LABELS } from "@/components/always-on-agents/status-styles.ts";
import { acceptsUserMessages } from "@/components/always-on-agents/chat-history.ts";
import { ConversationButton } from "@/components/always-on-agents/conversation-button.tsx";
import { TerminateConfirmationModal } from "@/components/always-on-agents/terminate-confirmation-modal.tsx";
import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { useApplicationContext } from "@/lib/use-application-context.ts";
import { AlwaysOnEventStatus, AlwaysOnInstanceDetail, AlwaysOnInstanceStatus } from "@/lib/types.ts";
import { ApiError } from "@/lib/api-error.ts";
import { PERMISSIONS } from "@/lib/permissions/codes.ts";

const api = new ApiClient(authenticationProviderInstance);
const REFRESH_MS = 5000;

const EVENT_STATUSES = Object.keys(EVENT_STATUS_LABELS) as AlwaysOnEventStatus[];

const STATUS_DESCRIPTIONS: Record<AlwaysOnInstanceStatus, string> = {
  running: "The agent processes incoming events as they arrive.",
  paused: "Events still queue, but the agent does not process them until you resume.",
  terminated: "The agent no longer processes events and cannot be restarted.",
};

export function InstanceDetail() {
  const { id: dataSetId, instanceId } = useParams();
  const navigate = useNavigate();
  const { availableAgents, account, hasDataSetPermission } = useApplicationContext()!;
  const [instance, setInstance] = useState<AlwaysOnInstanceDetail | null>(null);
  const [isAccessDenied, setIsAccessDenied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [terminateOpen, setTerminateOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const agentName = (id: number) => availableAgents.find(a => a.id === id)?.name ?? `Agent #${id}`;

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
    const interval = setInterval(fetchInstance, REFRESH_MS);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [instanceId]);

  const control = useCallback(async (action: "pause" | "resume" | "terminate") => {
    if (!instance) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await api.alwaysOnAgents().control(instance.id, action);
      setInstance({ ...instance, status: updated.status });
      setTerminateOpen(false);
    } catch (controlError) {
      const detail = controlError instanceof ApiError ? (controlError.response.data as { detail?: string }).detail : null;
      setError(detail ?? "Something went wrong. Please try again.");
      setTerminateOpen(false);
    } finally {
      setBusy(false);
    }
  }, [instance]);

  if (isAccessDenied) return <NotFound />;

  if (!instance) {
    return (
      <PageMain>
        <div className="text-muted-foreground text-sm">Loading...</div>
      </PageMain>
    );
  }

  const totalEvents = Object.values(instance.eventCounts).reduce((sum, count) => sum + count, 0);
  const instancePath = `/data-sets/${dataSetId}/always-on-agents/${instance.id}`;
  const canConverse = acceptsUserMessages(instance.acceptedEventTypes)
    && instance.status !== "terminated"
    && instance.createdByUserEmail === account?.email
    && hasDataSetPermission(PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.PUSH_EVENTS);
  const canControl = instance.createdByUserEmail === account?.email
    || hasDataSetPermission(PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.MANAGE_ALL);

  return (
    <PageMain>
      <PageHeading
        title={instance.alwaysOnAgentKey}
        description={`Agent: ${agentName(instance.agentId)}`}
      >
        <div className="ml-auto flex items-center gap-3">
          <InstanceStatusBadge status={instance.status} />
        </div>
      </PageHeading>

      <div className="space-y-6">
        {error && (
          <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-md">
            <p className="text-sm text-destructive">{error}</p>
          </div>
        )}

        <div className="space-y-3">
          <p className="text-sm font-medium">Details</p>
          <div className="flex gap-8 text-sm">
            <div>
              <p className="text-muted-foreground">Owner</p>
              <p>{instance.createdByUserEmail}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Started</p>
              <p>{new Date(instance.createdAt).toLocaleString("en-US")}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Accepted event types</p>
              <p className="font-mono">{instance.eventTypes.map(t => t.type).join(", ") || "—"}</p>
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <p className="text-sm font-medium">Events</p>
          <div className="flex gap-8 text-sm">
            <div>
              <p className="text-muted-foreground">Total</p>
              <p>{totalEvents}</p>
            </div>
            {EVENT_STATUSES.map(eventStatus => (
              <div key={eventStatus}>
                <p className="text-muted-foreground">{EVENT_STATUS_LABELS[eventStatus]}</p>
                <p>{instance.eventCounts[eventStatus]}</p>
              </div>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <ConversationButton
              showLabel
              acceptsUserMessages={acceptsUserMessages(instance.acceptedEventTypes)}
              canConverse={canConverse}
              onOpen={() => navigate(`${instancePath}/conversation`)}
            />
            <Button variant="outline" onClick={() => navigate(`${instancePath}/events`)}>
              <ListIcon className="h-4 w-4" />Events queue
            </Button>
          </div>
        </div>

        {canControl && (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <p className="text-sm font-medium">Lifecycle status:</p>
              <InstanceStatusBadge status={instance.status} />
            </div>
            <p className="text-sm text-muted-foreground">{STATUS_DESCRIPTIONS[instance.status]}</p>

            {instance.status !== "terminated" && (
              <div className="flex items-center gap-3">
                {instance.status === "running" ? (
                  <Button variant="outline" disabled={busy} onClick={() => control("pause")}>
                    <PauseIcon className="h-4 w-4" />Pause
                  </Button>
                ) : (
                  <Button variant="outline" disabled={busy} onClick={() => control("resume")}>
                    <PlayIcon className="h-4 w-4" />Resume
                  </Button>
                )}
                <Button variant="destructive" disabled={busy} onClick={() => setTerminateOpen(true)}>
                  <BanIcon className="h-4 w-4" />Terminate
                </Button>
              </div>
            )}
          </div>
        )}
      </div>

      <TerminateConfirmationModal
        open={terminateOpen}
        onOpenChange={setTerminateOpen}
        onConfirm={() => control("terminate")}
        terminating={busy}
      />
    </PageMain>
  );
}
