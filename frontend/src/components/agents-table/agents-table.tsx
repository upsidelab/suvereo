import { AgentPermissions } from "@/components/agent/hooks/use-agent-permissions.ts";
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table.tsx";
import { ListedAgent } from "@/lib/types.ts";
import { AgentRow } from "./agent-row.tsx";
import { AgentTypes } from "./hooks/use-agent-types.ts";
import { problemOf } from "./list-problem.ts";

interface AgentsTableProps {
  dataSetId: number;
  agents: ListedAgent[];
  agentTypes: AgentTypes;
  permissions: AgentPermissions;
  onDelete: (agent: ListedAgent) => void;
}

export function AgentsTable({ dataSetId, agents, agentTypes, permissions, onDelete }: AgentsTableProps) {
  return (
    <Table aria-label="Agents">
      <TableHeader>
        <TableRow>
          <TableHead className="w-full md:w-[40%] lg:w-[48%]">Agent</TableHead>
          <TableHead className="max-md:hidden">Status</TableHead>
          <TableHead className="w-0"><span className="sr-only">Actions</span></TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {agents.map((agent) => (
          <AgentRow
            key={agent.id}
            dataSetId={dataSetId}
            agent={agent}
            problem={problemOf(agent, agentTypes)}
            permissions={permissions}
            onDelete={() => onDelete(agent)}
          />
        ))}
      </TableBody>
    </Table>
  );
}
