import { Fragment, useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ListIcon, SettingsIcon } from "lucide-react";
import { PageMain } from "@/components/util/page-main.tsx";
import { PageHeading } from "@/components/util/page-heading.tsx";
import { NotFound } from "@/pages/not-found.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Separator } from "@/components/ui/separator.tsx";
import { EventStatusBadge, InstanceStatusBadge } from "@/components/always-on-agents/status-badges.tsx";
import { EVENT_STATUS_LABELS } from "@/components/always-on-agents/status-styles.ts";
import { acceptsUserMessages } from "@/components/always-on-agents/chat-history.ts";
import { ConversationButton } from "@/components/always-on-agents/conversation-button.tsx";
import { useCanManageInstance } from "@/components/always-on-agents/hooks/use-can-manage-instance.ts";
import { InstanceManager } from "@/components/always-on-agents/instance-manager.tsx";
import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { useApplicationContext } from "@/lib/use-application-context.ts";
import { AlwaysOnEventStatus, AlwaysOnInstanceDetail, AlwaysOnOwner } from "@/lib/types.ts";
import { ApiError } from "@/lib/api-error.ts";
import { PERMISSIONS } from "@/lib/permissions/codes.ts";

const api = new ApiClient(authenticationProviderInstance);
const REFRESH_MS = 5000;

const EVENT_STATUSES = Object.keys(EVENT_STATUS_LABELS) as AlwaysOnEventStatus[];

export function InstanceDetail() {
  const { id: dataSetId, instanceId } = useParams();
  const navigate = useNavigate();
  const { availableAgents, hasDataSetPermission } = useApplicationContext()!;
  const canManageInstance = useCanManageInstance();
  const [instance, setInstance] = useState<AlwaysOnInstanceDetail | null>(null);
  const [isAccessDenied, setIsAccessDenied] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const [owners, setOwners] = useState<AlwaysOnOwner[] | null>(null);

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

  const canSeeOwners = !!instance && (
    instance.isOwner || hasDataSetPermission(PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.VIEW_ALL)
  );

  const loadOwners = useCallback(() => {
    if (!instanceId || !canSeeOwners) return;
    api.alwaysOnAgents().listOwners(Number(instanceId)).then(setOwners).catch(() => setOwners(null));
  }, [instanceId, canSeeOwners]);

  useEffect(() => {
    loadOwners();
  }, [loadOwners]);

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
    && instance.isOwner
    && hasDataSetPermission(PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.PUSH_EVENTS);
  const canControl = canManageInstance(instance);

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
        <div className="space-y-6">
          <p className="text-base font-semibold">Details</p>
          <div className="grid gap-x-28 gap-y-10 md:grid-cols-[auto_auto] md:justify-start">
            <div className="space-y-10">
              <dl className="grid grid-cols-[auto_1fr] gap-x-8 gap-y-3 text-sm">
                <dt className="text-muted-foreground">Lifecycle status</dt>
                <dd><InstanceStatusBadge status={instance.status} /></dd>
                <dt className="text-muted-foreground">Started by</dt>
                <dd>{instance.createdByUserEmail}</dd>
                <dt className="text-muted-foreground">Started</dt>
                <dd>{new Date(instance.createdAt).toLocaleString("en-US")}</dd>
                {owners && (
                  <>
                    <dt className="text-muted-foreground">Owners</dt>
                    <dd>{owners.length === 0 ? "—" : owners.map(owner => <p key={owner.userId}>{owner.email}</p>)}</dd>
                  </>
                )}
                <dt className="text-muted-foreground">Accepted event types</dt>
                <dd>
                  {instance.eventTypes.length === 0
                    ? "—"
                    : instance.eventTypes.map(eventType => <p key={eventType.type}>{eventType.type}</p>)}
                </dd>
              </dl>
            </div>

            <div className="space-y-4">
              <p className="text-sm font-medium">Events</p>
              <div className="grid grid-cols-[auto_auto] items-center justify-start gap-x-4 gap-y-2 text-sm">
                <span className="inline-flex items-center px-2 py-1 text-xs font-medium">Total</span>
                <span className="text-right tabular-nums">{totalEvents}</span>
                {EVENT_STATUSES.map(eventStatus => (
                  <Fragment key={eventStatus}>
                    <span><EventStatusBadge status={eventStatus} /></span>
                    <span className="text-right tabular-nums">{instance.eventCounts[eventStatus]}</span>
                  </Fragment>
                ))}
              </div>
              <Button variant="outline" className="mt-4" onClick={() => navigate(`${instancePath}/events`)}>
                <ListIcon className="h-4 w-4" />Events queue
              </Button>
            </div>
          </div>
        </div>

        <div className="pt-8">
          <Separator />
        </div>

        <div className="flex items-center gap-3">
          <ConversationButton
            showLabel
            acceptsUserMessages={acceptsUserMessages(instance.acceptedEventTypes)}
            canConverse={canConverse}
            onOpen={() => navigate(`${instancePath}/conversation`)}
          />
          {canControl && (
            <Button variant="outline" onClick={() => setManageOpen(true)}>
              <SettingsIcon className="h-4 w-4" />Manage
            </Button>
          )}
        </div>
      </div>

      {canControl && (
        <InstanceManager
          instance={instance}
          open={manageOpen}
          onOpenChange={setManageOpen}
          onStatusChanged={status => setInstance({ ...instance, status })}
          onOwnersChanged={loadOwners}
        />
      )}
    </PageMain>
  );
}
