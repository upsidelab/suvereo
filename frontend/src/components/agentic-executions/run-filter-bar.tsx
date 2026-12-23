import { X } from "lucide-react";
import { RunCounts } from "@/components/agentic-executions/hooks/use-run-counts.ts";
import { RunFilters } from "@/components/agentic-executions/hooks/use-run-filters.ts";
import { statusOf } from "@/components/agentic-executions/runs.ts";
import { Button } from "@/components/ui/button.tsx";
import { TabsList, TabsTrigger } from "@/components/ui/tabs.tsx";
import { FilterMenu } from "@/components/util/filter-menu.tsx";
import { useApplicationContext } from "@/lib/use-application-context.ts";

const ALL_AGENTS = "all";

function activeCount({ running, waiting }: RunCounts): string | undefined {
  if (running === undefined) return undefined;
  return waiting ? `${running} · ${waiting} waiting` : `${running}`;
}

interface RunFilterBarProps {
  filters: RunFilters;
  counts: RunCounts;
  canViewAll: boolean;
  onClear: () => void;
  focusList: () => void;
}

export function RunFilterBar({ filters, counts, canViewAll, onClear, focusList }: RunFilterBarProps) {
  const { availableAgents, isLoadingAgents } = useApplicationContext()!;
  const { agentId } = filters;

  const canPickAgent = isLoadingAgents || availableAgents.length > 0;
  const agentOptions = [
    { value: ALL_AGENTS, label: "All" },
    ...availableAgents.map(({ id, name }) => ({ value: id.toString(), label: name })),
  ];

  const clearAgent = () => {
    if (!canPickAgent) focusList();
    filters.setAgentId(undefined);
  };

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2.5">
      <TabsList className="flex-wrap">
        <TabsTrigger value="all">All</TabsTrigger>
        <TabsTrigger value="running" count={activeCount(counts)}>Running</TabsTrigger>
        <TabsTrigger value="failed" count={counts.failed}>Failed</TabsTrigger>
      </TabsList>

      {filters.tab === undefined && (
        <Button variant="outline" size="sm" className="h-8" onClick={onClear}>
          Status: {filters.statuses
            .map((status) => statusOf({ status, failure_code: null, failure_explanation: null }).label)
            .join(", ")}
          <X aria-hidden="true" />
          <span className="sr-only">Remove filter</span>
        </Button>
      )}

      {canViewAll && (
        <FilterMenu
          label="Started by"
          value={filters.mine ? "me" : "everyone"}
          options={[{ value: "everyone", label: "Everyone" }, { value: "me", label: "Me" }]}
          onValueChange={(value) => filters.setMine(value === "me")}
        />
      )}

      {(canPickAgent || agentId !== undefined) && (
        <FilterMenu
          label="Agent"
          value={agentId?.toString() ?? ALL_AGENTS}
          options={agentOptions}
          fallback={isLoadingAgents ? "…" : `#${agentId}`}
          onValueChange={(value) => filters.setAgentId(value === ALL_AGENTS ? undefined : Number(value))}
          clear={agentId === undefined ? undefined : { label: "Show all agents", onClear: clearAgent }}
        />
      )}
    </div>
  );
}
