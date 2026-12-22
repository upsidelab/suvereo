import { ReactNode, useRef } from "react";
import { ChevronDown, X } from "lucide-react";
import { RunCounts } from "@/components/agentic-executions/hooks/use-run-counts.ts";
import { RunFilters } from "@/components/agentic-executions/hooks/use-run-filters.ts";
import { runAgentName, statusOf } from "@/components/agentic-executions/runs.ts";
import { Button } from "@/components/ui/button.tsx";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu.tsx";
import { TabsList, TabsTrigger } from "@/components/ui/tabs.tsx";
import { useApplicationContext } from "@/lib/use-application-context.ts";
import { cn } from "@/lib/utils.ts";

const ALL_AGENTS = "all";

function activeCount({ running, waiting }: RunCounts): string | undefined {
  if (running === undefined) return undefined;
  return waiting ? `${running} · ${waiting} waiting` : `${running}`;
}

function FilterMenu({ children, ...group }: { children: ReactNode; value: string; onValueChange: (value: string) => void }) {
  return (
    <DropdownMenuContent
      align="start"
      className="max-h-[var(--radix-dropdown-menu-content-available-height)] max-w-xs overflow-y-auto"
    >
      <DropdownMenuRadioGroup {...group}>{children}</DropdownMenuRadioGroup>
    </DropdownMenuContent>
  );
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
  const agentButton = useRef<HTMLButtonElement>(null);
  const { agentId } = filters;

  const canPickAgent = isLoadingAgents || availableAgents.length > 0;
  const agentName = agentId === undefined
    ? "All"
    : runAgentName({ agent: agentId }, availableAgents) ?? (isLoadingAgents ? "…" : `#${agentId}`);

  const clearAgent = () => {
    if (canPickAgent) agentButton.current?.focus();
    else focusList();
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
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="h-8">
              Started by: {filters.mine ? "Me" : "Everyone"}
              <ChevronDown aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <FilterMenu
            value={filters.mine ? "me" : "everyone"}
            onValueChange={(value) => filters.setMine(value === "me")}
          >
            <DropdownMenuRadioItem value="everyone">Everyone</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="me">Me</DropdownMenuRadioItem>
          </FilterMenu>
        </DropdownMenu>
      )}

      {(canPickAgent || agentId !== undefined) && (
        <div className="flex min-w-0">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                ref={agentButton}
                variant="outline"
                size="sm"
                className={cn("relative h-8 min-w-0", agentId !== undefined && "rounded-r-none border-r-0 pr-1.5 focus-visible:z-10")}
              >
                <span className="max-w-60 truncate">Agent: {agentName}</span>
                {agentId === undefined && <ChevronDown aria-hidden="true" />}
              </Button>
            </DropdownMenuTrigger>
            <FilterMenu
              value={agentId?.toString() ?? ALL_AGENTS}
              onValueChange={(value) => filters.setAgentId(value === ALL_AGENTS ? undefined : Number(value))}
            >
              <DropdownMenuRadioItem value={ALL_AGENTS}>All</DropdownMenuRadioItem>
              {availableAgents.map((agent) => (
                <DropdownMenuRadioItem key={agent.id} value={agent.id.toString()}>
                  <span className="truncate">{agent.name}</span>
                </DropdownMenuRadioItem>
              ))}
            </FilterMenu>
          </DropdownMenu>
          {agentId !== undefined && (
            <Button
              variant="outline"
              size="sm"
              className="relative h-8 rounded-l-none border-l-0 pl-1.5 pr-2.5 focus-visible:z-10"
              aria-label="Show all agents"
              onClick={clearAgent}
            >
              <X aria-hidden="true" />
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
