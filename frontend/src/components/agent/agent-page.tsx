import { useState } from "react";
import { Navigate } from "react-router-dom";
import { Button } from "@/components/ui/button.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { EmptyState } from "@/components/util/empty-state.tsx";
import { LinkTabs } from "@/components/util/link-tabs.tsx";
import { PageMain } from "@/components/util/page-main.tsx";
import { useBreadcrumbs } from "@/lib/breadcrumbs.ts";
import { useApplicationContext } from "@/lib/use-application-context.ts";
import { NotFound } from "@/pages/not-found.tsx";
import { AgentHeader } from "./agent-header.tsx";
import { AgentOverview } from "./overview/agent-overview.tsx";
import { agentPath, agentSettingsPath } from "./agent-paths.ts";
import { useAgent } from "./hooks/use-agent.ts";
import { useSettingsProblem } from "./hooks/use-settings-problem.ts";
import { AgentSettings } from "./settings/agent-settings.tsx";

function AgentSkeleton() {
  return (
    <div role="status" aria-label="Loading the agent">
      <Skeleton className="mb-3 h-8 w-64 max-w-full" />
      <Skeleton className="mb-3 h-4 w-96 max-w-full" />
      <Skeleton className="mb-10 h-4 w-80 max-w-full" />
      <Skeleton className="h-64 rounded-tray" />
    </div>
  );
}

export interface AgentPageProps {
  dataSetId: number;
  agentId: number;
  tab: "overview" | "settings";
}

export function AgentPage({ dataSetId, agentId, tab }: AgentPageProps) {
  const { removeAgent } = useApplicationContext()!;
  const { agent, setAgent, isNotFound, hasFailed, retry } = useAgent(dataSetId, agentId);
  const problem = useSettingsProblem(agent);
  const [isDeleted, setIsDeleted] = useState(false);
  const listPath = `/data-sets/${dataSetId}/agents`;
  useBreadcrumbs("workspace", { label: "Agents", to: listPath }, { label: agent?.name ?? `Agent ${agentId}` });

  if (isNotFound) return <NotFound />;
  // Without the page, nothing asks about unsaved changes to an agent that is gone.
  if (isDeleted) return <Navigate to={listPath} replace />;

  const onDeleted = () => {
    setIsDeleted(true);
    removeAgent(agentId);
  };

  return (
    <PageMain>
      {!agent && !hasFailed && <AgentSkeleton />}
      {!agent && hasFailed && (
        <EmptyState title="This agent didn't load" description="Something went wrong on the way. Try again in a moment.">
          <Button variant="outline" onClick={retry}>Try again</Button>
        </EmptyState>
      )}
      {agent && (
        <>
          <AgentHeader agent={agent} problem={problem} onDeleted={onDeleted} />
          <LinkTabs
            label={agent.name}
            tabs={[
              { label: "Overview", to: agentPath(dataSetId, agentId) },
              { label: "Settings", to: agentSettingsPath(dataSetId, agentId) },
            ]}
            className="mb-10"
          />
          {tab === "overview"
            ? <AgentOverview agent={agent} problem={problem} />
            : <AgentSettings agent={agent} problem={problem} onSaved={setAgent} />}
        </>
      )}
    </PageMain>
  );
}
