import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeftIcon } from "lucide-react";
import { PageMain } from "@/components/util/page-main.tsx";
import { PageHeading } from "@/components/util/page-heading.tsx";
import { NotFound } from "@/pages/not-found.tsx";
import { EventsTable } from "@/components/always-on-agents/events-table.tsx";
import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { useApplicationContext } from "@/lib/use-application-context.ts";
import { AlwaysOnInstanceDetail } from "@/lib/types.ts";
import { ApiError } from "@/lib/api-error.ts";
import { useBreadcrumbs } from "@/lib/breadcrumbs.ts";

const api = new ApiClient(authenticationProviderInstance);

export function InstanceEvents() {
  const { id: dataSetId, instanceId } = useParams();
  const { availableAgents } = useApplicationContext()!;
  const [instance, setInstance] = useState<AlwaysOnInstanceDetail | null>(null);
  const [isAccessDenied, setIsAccessDenied] = useState(false);
  useBreadcrumbs(
    "workspace",
    { label: "Always-on agents", to: `/data-sets/${dataSetId}/always-on-agents` },
    {
      label: instance?.alwaysOnAgentKey ?? `Instance #${instanceId}`,
      to: `/data-sets/${dataSetId}/always-on-agents/${instanceId}`,
    },
    { label: "Events" },
  );

  useEffect(() => {
    if (!instanceId) return;
    let active = true;
    api.alwaysOnAgents().getInstance(Number(instanceId))
      .then(data => {
        if (active) setInstance(data);
      })
      .catch(fetchError => {
        if (!active) return;
        if (fetchError instanceof ApiError && [403, 404].includes(fetchError.response.status)) {
          setIsAccessDenied(true);
          return;
        }
        throw fetchError;
      });
    return () => {
      active = false;
    };
  }, [instanceId]);

  if (isAccessDenied) return <NotFound />;

  if (!instance) {
    return (
      <PageMain>
        <div className="text-muted-foreground text-sm">Loading...</div>
      </PageMain>
    );
  }

  const agentName = availableAgents.find(a => a.id === instance.agentId)?.name ?? `Agent #${instance.agentId}`;

  return (
    <PageMain>
      <PageHeading
        title="Events queue"
        description={`${instance.alwaysOnAgentKey} · Agent: ${agentName}`}
      />
      <div className="space-y-6">
        <Link
          to={`/data-sets/${dataSetId}/always-on-agents/${instance.id}`}
          className="inline-flex items-center gap-1 text-sm text-primary underline-offset-4 hover:underline"
        >
          <ArrowLeftIcon className="h-4 w-4" />Back to instance
        </Link>
        <EventsTable instanceId={instance.id} />
      </div>
    </PageMain>
  );
}
