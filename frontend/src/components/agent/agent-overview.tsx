import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button.tsx";
import { DATA_SET_PAGES } from "@/lib/permissions/pages.ts";
import { AgentDetails } from "@/lib/types.ts";
import { useApplicationContext } from "@/lib/use-application-context.ts";
import { agentSettingsPath } from "./agent-paths.ts";
import { useAgentPermissions } from "./hooks/use-agent-permissions.ts";
import { SettingsProblem } from "./settings-problem.ts";
import { SettingsProblemAlert } from "./settings-problem-alert.tsx";

interface AgentOverviewProps {
  agent: AgentDetails;
  problem: SettingsProblem | null;
}

export function AgentOverview({ agent, problem }: AgentOverviewProps) {
  const { hasDataSetPermission } = useApplicationContext()!;
  const { id, dataset } = agent;
  const { canChange } = useAgentPermissions(dataset);
  const canOpen = (page: "agentic-executions" | "conversations") =>
    DATA_SET_PAGES[page].some((code) => hasDataSetPermission(code, dataset));

  return (
    <div className="flex flex-col gap-10">
      {problem && (
        <SettingsProblemAlert
          agent={agent}
          problem={problem}
          action={canChange && problem.kind !== "plugin-missing" && (
            <Button variant="outline" size="sm" asChild><Link to={agentSettingsPath(dataset, id)}>Open Settings</Link></Button>
          )}
        />
      )}
      <div className="flex flex-wrap gap-2">
        {canOpen("agentic-executions") && (
          <Button variant="outline" asChild>
            <Link to={`/data-sets/${dataset}/agentic-executions?agent_id=${id}`}>View its agentic executions</Link>
          </Button>
        )}
        {canOpen("conversations") && (
          <Button variant="outline" asChild>
            <Link to={`/data-sets/${dataset}/conversations?agent_id=${id}`}>View its conversations</Link>
          </Button>
        )}
      </div>
    </div>
  );
}
