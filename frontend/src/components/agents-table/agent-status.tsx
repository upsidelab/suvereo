import { Link } from "react-router-dom";
import { agentSettingsPath } from "@/components/agent/agent-paths.ts";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { StatusIndicator } from "@/components/util/status-indicator.tsx";
import { formatAgo } from "@/lib/time.ts";
import { ListedAgent } from "@/lib/types.ts";
import { ListProblem } from "./list-problem.ts";

interface AgentStatusProps {
  dataSetId: number;
  agent: ListedAgent;
  problem: ListProblem | null;
  canFix: boolean;
}

export function AgentStatus({ dataSetId, agent: { id, name, last_activity_at }, problem, canFix }: AgentStatusProps) {
  if (!problem) {
    return <span className="text-fg-tertiary">{last_activity_at ? `Last used ${formatAgo(last_activity_at)}` : "Not used yet"}</span>;
  }
  if (problem.isUncertain) {
    return <Skeleton className="h-5 w-40 max-w-full" />;
  }
  if (problem.kind === "plugin-missing") {
    return <StatusIndicator status="danger" label="Not working" detail="Its plugin isn't installed" />;
  }
  return (
    <span className="flex flex-wrap items-center gap-x-5 gap-y-1">
      <StatusIndicator status="danger" label="Settings no longer valid" />
      {canFix && (
        <Link
          to={agentSettingsPath(dataSetId, id)}
          className="relative rounded-xs font-medium text-fg-link underline-offset-4 focus-ring hover:underline"
        >
          Fix<span className="sr-only"> {name}</span>
        </Link>
      )}
    </span>
  );
}
