import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { BanIcon, PauseIcon, PlayIcon } from "lucide-react";
import { PageMain } from "@/components/util/page-main.tsx";
import { PageHeading } from "@/components/util/page-heading.tsx";
import { NotFound } from "@/pages/not-found.tsx";
import { Button } from "@/components/ui/button.tsx";
import { StatusIndicator } from "@/components/util/status-indicator.tsx";
import { EVENT_STATUS, INSTANCE_STATUS } from "@/components/always-on-agents/statuses.ts";
import { ConfirmDialog } from "@/components/util/confirm-dialog.tsx";
import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { useApplicationContext } from "@/lib/use-application-context.ts";
import { AlwaysOnEventStatus, AlwaysOnInstanceDetail, AlwaysOnInstanceStatus } from "@/lib/types.ts";
import { ApiError } from "@/lib/api-error.ts";
import { PERMISSIONS } from "@/lib/permissions/codes.ts";
import { useBreadcrumbs } from "@/lib/breadcrumbs.ts";

const api = new ApiClient(authenticationProviderInstance);
const REFRESH_MS = 5000;

const EVENT_STATUSES = Object.keys(EVENT_STATUS) as AlwaysOnEventStatus[];

const STATUS_DESCRIPTIONS: Record<AlwaysOnInstanceStatus, string> = {
  running: "The agent processes incoming events as they arrive.",
  paused: "Events still queue, but the agent does not process them until you resume.",
  terminated: "The agent no longer processes events and cannot be restarted.",
};

export function InstanceDetail() {
  const { id: dataSetId, instanceId } = useParams();
  const { availableAgents, account, hasDataSetPermission } = useApplicationContext()!;
  const [instance, setInstance] = useState<AlwaysOnInstanceDetail | null>(null);
  const [isAccessDenied, setIsAccessDenied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [terminateOpen, setTerminateOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useBreadcrumbs(
    "workspace",
    { label: "Always-on agents", to: `/data-sets/${dataSetId}/always-on-agents` },
    { label: instance?.alwaysOnAgentKey ?? `Instance #${instanceId}` },
  );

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

  const control = useCallback(async (action: "pause" | "resume") => {
    if (!instance) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await api.alwaysOnAgents().control(instance.id, action);
      setInstance((current) => current && { ...current, status: updated.status });
    } catch (controlError) {
      const detail = controlError instanceof ApiError ? (controlError.response.data as { detail?: string }).detail : null;
      setError(detail ?? "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }, [instance]);

  const terminate = async () => {
    if (!instance) return;
    const updated = await api.alwaysOnAgents().control(instance.id, "terminate");
    setInstance((current) => current && { ...current, status: updated.status });
    setError(null);
  };

  if (isAccessDenied) return <NotFound />;

  if (!instance) {
    return (
      <PageMain>
        <div className="text-muted-foreground text-sm">Loading...</div>
      </PageMain>
    );
  }

  const totalEvents = Object.values(instance.eventCounts).reduce((sum, count) => sum + count, 0);
  const canControl = instance.ownerEmail === account?.email
    || hasDataSetPermission(PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.MANAGE_ALL);

  return (
    <PageMain>
      <PageHeading
        title={instance.alwaysOnAgentKey}
        description={`Agent: ${agentName(instance.agentId)}`}
      >
        <StatusIndicator {...INSTANCE_STATUS[instance.status]} />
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
              <p>{instance.ownerEmail}</p>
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
                <p className="text-muted-foreground">{EVENT_STATUS[eventStatus].label}</p>
                <p>{instance.eventCounts[eventStatus]}</p>
              </div>
            ))}
          </div>
          <Link
            to={`/data-sets/${dataSetId}/always-on-agents/${instance.id}/events`}
            className="inline-block text-sm text-primary underline-offset-4 hover:underline"
          >
            View events queue
          </Link>
        </div>

        {canControl && (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <p className="text-sm font-medium">Lifecycle status:</p>
              <StatusIndicator {...INSTANCE_STATUS[instance.status]} />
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

      <ConfirmDialog
        open={terminateOpen}
        onOpenChange={setTerminateOpen}
        title="Terminate always-on agent"
        description={
          <>
            <p className="font-medium">This action is irreversible: a terminated instance cannot be restarted.</p>
            <p>
              Once terminated, the instance rejects new events. Events already in the queue are no longer processed,
              but remain visible in the events list.
            </p>
          </>
        }
        confirmLabel="Terminate"
        pendingLabel="Terminating..."
        onConfirm={terminate}
      />
    </PageMain>
  );
}
