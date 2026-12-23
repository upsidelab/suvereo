import { Link } from "react-router-dom";
import { LoadFailed } from "@/components/data-sets/load-failed.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { PageSection } from "@/components/util/page-section.tsx";
import { PERMISSIONS } from "@/lib/permissions/codes.ts";
import { DATA_SET_PAGES } from "@/lib/permissions/pages.ts";
import { AgentDetails } from "@/lib/types.ts";
import { useApplicationContext } from "@/lib/use-application-context.ts";
import { cn } from "@/lib/utils.ts";
import { agentSettingsPath } from "../agent-paths.ts";
import { SettingsProblem } from "../settings-problem.ts";
import { SettingsProblemAlert } from "../settings-problem-alert.tsx";
import { FailingRunsAlert } from "./failing-runs-alert.tsx";
import { failureStreak } from "./failure-streak.ts";
import { NothingYet } from "./nothing-yet.tsx";
import { RecentConversations } from "./recent-conversations.tsx";
import { RecentRuns } from "./recent-runs.tsx";
import { StartFromApi } from "./start-from-api.tsx";
import { useAgentRuns } from "./use-agent-runs.ts";

interface AgentOverviewProps {
  agent: AgentDetails;
  problem: SettingsProblem | null;
}

/** What the agent has been doing, what is wrong with it, and how other systems start it. */
export function AgentOverview({ agent, problem }: AgentOverviewProps) {
  const { hasDataSetPermission } = useApplicationContext()!;
  const { id, dataset } = agent;
  const can = (code: string) => hasDataSetPermission(code, dataset);
  const isPluginMissing = problem?.kind === "plugin-missing";
  const canSeeConversations = DATA_SET_PAGES.conversations.some(can);
  const seesOnlyOwnRuns = !can(PERMISSIONS.AGENTIC_EXECUTION.VIEW_ALL);

  const canSeeRuns = DATA_SET_PAGES["agentic-executions"].some(can);
  const { runs, definitions, isLoading, showsRuns } = useAgentRuns(id, {
    canSeeRuns,
    canSeeDefinitions: can(PERMISSIONS.AGENTIC_EXECUTION.CREATE) && !isPluginMissing,
  });
  const runsPath = `/data-sets/${dataset}/agentic-executions`;
  const runsOfAgentPath = `${runsPath}?agent_id=${id}`;
  const isEmpty = !showsRuns && !canSeeConversations && !definitions.hasFailed && !definitions.value?.length;
  const streak = runs.value ? failureStreak(runs.value) : null;

  return (
    <div className="flex flex-col gap-10">
      {problem && (
        <SettingsProblemAlert
          agent={agent}
          problem={problem}
          action={can(PERMISSIONS.AGENT.CHANGE) && !isPluginMissing && (
            <Button variant="outline" size="sm" asChild><Link to={agentSettingsPath(dataset, id)}>Open Settings</Link></Button>
          )}
        />
      )}
      {isLoading ? <Skeleton role="status" aria-label="Loading the overview" className="h-72 rounded-tray" /> : (
        <>
          {streak && <FailingRunsAlert streak={streak} isOwn={seesOnlyOwnRuns} path={`${runsOfAgentPath}&status=failed`} />}
          {(showsRuns || canSeeConversations) && (
            <div className={cn("grid gap-x-6 gap-y-10", showsRuns && canSeeConversations && "xl:grid-cols-2")}>
              {showsRuns && (
                <RecentRuns
                  runs={runs.value && runs.value.results.slice(0, 3)}
                  onRetry={runs.retry}
                  isRetrying={runs.isRetrying}
                  isOwn={seesOnlyOwnRuns}
                  listPath={runsOfAgentPath}
                  pathOf={(run) => `${runsPath}/${run.id}`}
                />
              )}
              {canSeeConversations && (
                <RecentConversations
                  dataSetId={dataset}
                  agentId={id}
                  isOwn={!can(PERMISSIONS.CONVERSATION.VIEW_ALL)}
                  canStart={can(PERMISSIONS.CONVERSATION.CONVERSE) && !problem}
                />
              )}
            </div>
          )}
          {definitions.hasFailed && (
            <PageSection title="Start from the API">
              <LoadFailed
                message="The execution definitions didn't load."
                onRetry={definitions.retry}
                isRetrying={definitions.isRetrying}
              />
            </PageSection>
          )}
          {!!definitions.value?.length && <StartFromApi agent={agent} definitions={definitions.value} />}
          {isEmpty && (
            <NothingYet>
              {canSeeRuns ? "No agentic executions yet." : "You don't have access to this agent's conversations or agentic executions."}
            </NothingYet>
          )}
        </>
      )}
    </div>
  );
}
