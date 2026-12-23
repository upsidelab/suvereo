import { AgentMenu } from "@/components/agent/agent-menu.tsx";
import { agentPath } from "@/components/agent/agent-paths.ts";
import { AgentPermissions } from "@/components/agent/hooks/use-agent-permissions.ts";
import { chatObstacle } from "@/components/agent/settings-problem.ts";
import { TableCell, TableRow } from "@/components/ui/table.tsx";
import { RowLink } from "@/components/util/row-link.tsx";
import { ListedAgent } from "@/lib/types.ts";
import { AgentStatus } from "./agent-status.tsx";
import { ListProblem } from "./list-problem.ts";

interface AgentRowProps {
  dataSetId: number;
  agent: ListedAgent;
  problem: ListProblem | null;
  permissions: AgentPermissions;
  onDelete: () => void;
}

export function AgentRow({ dataSetId, agent, problem, permissions, onDelete }: AgentRowProps) {
  const { canChange } = permissions;
  const status = <AgentStatus dataSetId={dataSetId} agent={agent} problem={problem} canFix={canChange} />;

  return (
    <TableRow className="relative [&:has([data-state=open])>td]:bg-surface-hover">
      <TableCell className="max-w-0">
        <div className="flex flex-col gap-0.5">
          <RowLink to={agentPath(dataSetId, agent.id)} title={agent.name}>{agent.name}</RowLink>
          {agent.description && <span className="truncate text-fg-tertiary">{agent.description}</span>}
          <div className="mt-1.5 md:hidden">{status}</div>
        </div>
      </TableCell>
      <TableCell className="max-w-0 max-md:hidden">{status}</TableCell>
      <TableCell className="text-right max-md:align-top">
        <AgentMenu
          dataSetId={dataSetId}
          agent={agent}
          permissions={permissions}
          onDelete={onDelete}
          row={{ chatObstacle: chatObstacle(problem, canChange) }}
        />
      </TableCell>
    </TableRow>
  );
}
